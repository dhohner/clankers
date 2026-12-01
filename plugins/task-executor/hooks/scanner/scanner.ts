// Keeps the stored progress in step with the task folder. The timer and
// /task-progress each start scans, so a scan can start while an earlier one is
// still reading files or waiting on its write. Each scan takes a ticket in
// start order, and only the newest ticket's progress may replace the stored one.
//
// These are functions over a `Scanner` record, not methods: `claude plugin
// validate` follows `$` into plain function calls only.

import type { EngineInterface } from "claude-code";

import type { TaskProgress } from "../../types";
import { buildProgress } from "../progress/build-progress";
import type { FileText } from "../progress/task-folder";
import { readProgress, updateProgress } from "../state";
import { readFolder } from "./read-folder";
import type { Reading } from "./read-folder";

type Scanner = {
  // The readings the stored progress was built from, which the next scan reuses.
  storedReadings: ReadonlyMap<string, Reading>;
  latestTicket: number;
  writesInFlight: number;
  // False before the first scan publishes, and after an older scan's write lands,
  // since that write may have replaced progress a newer scan judged current.
  isStoredCurrent: boolean;
};

// `reuse-unchanged` reuses a file's earlier reading while its size and
// modification time stay the same, and `reread-all` reads every file.
type ScanMode = "reuse-unchanged" | "reread-all";

// A scan's reading of the folder, or none when its listing failed while the
// folder may still exist, which leaves the stored progress as it was.
type Scan =
  | { isKnown: true; ticket: number; mode: ScanMode; readings: ReadonlyMap<string, Reading> }
  | { isKnown: false };

export function createScanner(): Scanner {
  return { storedReadings: new Map(), latestTicket: 0, writesInFlight: 0, isStoredCurrent: false };
}

export async function scan($: EngineInterface, scanner: Scanner, mode: ScanMode): Promise<void> {
  const folder = await readScan($, scanner, mode);
  if (folder.isKnown) await publishScan($, scanner, folder);
}

// Takes a ticket and reads the folder.
export async function readScan(
  $: EngineInterface,
  scanner: Scanner,
  mode: ScanMode,
): Promise<Scan> {
  const ticket = ++scanner.latestTicket;
  const earlier = mode === "reread-all" ? new Map() : scanner.storedReadings;
  const listing = await readFolder($, earlier);
  if (!listing.isKnown) return { isKnown: false };
  return { isKnown: true, ticket, mode, readings: listing.readings };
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
  { ticket, mode, readings }: Extract<Scan, { isKnown: true }>,
): Promise<void> {
  const isCurrent =
    mode === "reuse-unchanged" &&
    scanner.isStoredCurrent &&
    scanner.writesInFlight === 0 &&
    isSameContent(scanner.storedReadings, readings);
  if (!isCurrent) {
    const files = new Map([...readings].map(([name, { content }]) => [name, content]));
    await store($, scanner, ticket, buildProgress(files));
  }
  if (!isLatest(scanner, ticket)) return;
  scanner.storedReadings = readings;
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

function isSameContent(
  earlier: ReadonlyMap<string, Reading>,
  latest: ReadonlyMap<string, Reading>,
): boolean {
  if (earlier.size !== latest.size) return false;
  const textOf = (content: FileText) => (content.isRead ? content.text : undefined);
  for (const [name, { content }] of latest) {
    const known = earlier.get(name);
    if (known === undefined || textOf(known.content) !== textOf(content)) return false;
  }
  return true;
}
