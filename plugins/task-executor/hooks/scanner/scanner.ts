// Keeps the stored progress in step with the task folder. The timer and
// /task-progress each start scans, so a scan can start while an earlier one is
// still reading files or waiting on its write. Each scan takes a ticket once it
// knows its folder, in that order, and only the newest ticket's progress may
// replace the stored one. A scan that only reused the stored folder must not
// outrank a lookup still in flight, so folders are ordered by when their lookup
// started instead. A forced reread is ordered apart from both: until it or a
// scan with a later ticket publishes, scans read every file rather than reuse
// readings that may predate the reread.
//
// These are functions over a `Scanner` record, not methods: `claude plugin
// validate` follows `$` into plain function calls only.

import type { EngineInterface } from "claude-code";

import type { TaskProgress } from "../../types";
import { buildProgress } from "../progress/build-progress";
import { isSameFiles } from "../progress/task-folder";
import { readProgress, updateProgress } from "../state";
import { findTaskFolder, readFolder } from "./read-folder";
import type { FolderPlace, Reading } from "./read-folder";

type Scanner = {
  // The readings the stored progress was built from, the folder they came
  // from and the ticket of their scan. The next scan reuses them while it reads
  // that folder.
  stored: {
    folder: string | undefined;
    readings: ReadonlyMap<string, Reading>;
    ticket: number;
  };
  // The task folder the latest lookup found, which the next scan reuses, and
  // the start number of that lookup.
  place: FolderPlace | undefined;
  placeStart: number;
  latestStart: number;
  latestTicket: number;
  // The ticket of the latest `reread-all` scan.
  rereadTicket: number;
  writesInFlight: number;
  // False before the first scan publishes, and after an older scan's write lands,
  // since that write may have replaced progress a newer scan judged current.
  isStoredCurrent: boolean;
};

// `reuse-unchanged` reuses a file's earlier reading while its size and
// modification time stay the same, and the folder found for an unchanged session
// root. `reread-all` reads every file and finds the folder again.
type ScanMode = "reuse-unchanged" | "reread-all";

// A scan's reading of the folder, or none when its listing failed while the
// folder may still exist, which leaves the stored progress as it was.
type Scan =
  | {
      isKnown: true;
      ticket: number;
      mode: ScanMode;
      folder: string;
      readings: ReadonlyMap<string, Reading>;
    }
  | { isKnown: false };

export function createScanner(): Scanner {
  return {
    stored: { folder: undefined, readings: new Map(), ticket: 0 },
    place: undefined,
    placeStart: 0,
    latestStart: 0,
    latestTicket: 0,
    rereadTicket: 0,
    writesInFlight: 0,
    isStoredCurrent: false,
  };
}

export async function scan($: EngineInterface, scanner: Scanner, mode: ScanMode): Promise<void> {
  const scanned = await readScan($, scanner, mode);
  if (scanned.isKnown) await publishScan($, scanner, scanned);
}

// Finds the task folder, takes a ticket and reads the folder.
export async function readScan(
  $: EngineInterface,
  scanner: Scanner,
  mode: ScanMode,
): Promise<Scan> {
  const start = ++scanner.latestStart;
  const isRereading = mode === "reread-all";
  const known = scanner.place;
  const { place, isLookedUp } = await findTaskFolder($, known, isRereading);
  // A lookup that started later may have stored its folder meanwhile, and a
  // reused folder stands only while no lookup has replaced it. Either way the
  // scan reads the stored folder, which is the freshest one found.
  if (isLookedUp) {
    if (start > scanner.placeStart) {
      scanner.place = place;
      scanner.placeStart = start;
    }
  } else if (scanner.place === known) {
    scanner.place = place;
  }
  const ticket = ++scanner.latestTicket;
  if (isRereading) scanner.rereadTicket = ticket;
  const folder = (scanner.place ?? place).folder;
  // A reread sets `rereadTicket` past every stored ticket, so it reuses nothing.
  const isStoredReusable =
    scanner.stored.folder === folder && scanner.stored.ticket >= scanner.rereadTicket;
  const earlier = isStoredReusable ? scanner.stored.readings : new Map();
  const listing = await readFolder($, folder, earlier);
  if (!listing.isKnown) return { isKnown: false };
  return { isKnown: true, ticket, mode, folder, readings: listing.readings };
}

// Stores the progress of a scan's readings unless their text matches the
// readings the stored progress was built from. Comparing text catches an edit
// that kept a file's size and modification time once a scan rereads the file.
// A `reread-all` scan always compares with the stored value itself, since
// another hook may have rewritten a write so it differs from those readings.
// While an older write is in flight the scan stores anyway: that write may hold
// an older reading and land after this scan, so its readings cannot stand for
// what ends up stored.
export async function publishScan(
  $: EngineInterface,
  scanner: Scanner,
  { ticket, mode, folder, readings }: Extract<Scan, { isKnown: true }>,
): Promise<void> {
  const isCurrent =
    mode === "reuse-unchanged" &&
    scanner.isStoredCurrent &&
    scanner.writesInFlight === 0 &&
    isSameFiles(scanner.stored.readings, readings, (reading) => reading.content);
  if (!isCurrent) {
    const files = new Map([...readings].map(([name, { content }]) => [name, content]));
    await store($, scanner, ticket, buildProgress(files));
  }
  if (!isLatest(scanner, ticket)) return;
  scanner.stored = { folder, readings, ticket };
  scanner.isStoredCurrent = true;
}

function isLatest(scanner: Scanner, ticket: number): boolean {
  return ticket === scanner.latestTicket;
}

async function store(
  $: EngineInterface,
  scanner: Scanner,
  ticket: number,
  next: TaskProgress,
): Promise<void> {
  // Taken before the read: a write that is in flight may land after the read
  // and replace what it saw, so the read cannot show that `next` is stored.
  const isWriteInFlight = scanner.writesInFlight > 0;
  const isStored = JSON.stringify(await readProgress($)) === JSON.stringify(next);
  if (isStored && !isWriteInFlight) return;
  scanner.writesInFlight += 1;
  try {
    await updateProgress($, (stored) => (isLatest(scanner, ticket) ? next : stored));
  } finally {
    scanner.writesInFlight -= 1;
    if (!isLatest(scanner, ticket)) scanner.isStoredCurrent = false;
  }
}
