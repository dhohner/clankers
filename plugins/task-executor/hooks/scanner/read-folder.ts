import type { EngineInterface } from "claude-code";

import { TASK_FOLDER, isProgressFile } from "../progress/task-folder";
import type { FileText } from "../progress/task-folder";
import { readText } from "./read-text";
import { MAX_REUSES } from "./timing";

// One file's content, with the listing's size and modification time at its
// read and the number of scans since then that reused it.
export type Reading = { size: number; mtimeMs: number; content: FileText; reuses: number };

// What the folder holds. A missing folder holds nothing, while a failed listing
// of a folder that still exists, or may, leaves its contents unknown.
type Listing = { isKnown: true; readings: Map<string, Reading> } | { isKnown: false };

// The task folder found for one session root. A place is unconfirmed when
// detection rejected and the session root stood in for the copy's root; scans
// reuse it MAX_REUSES times before they run detection again.
export type FolderPlace =
  | { sessionRoot: string; folder: string; isConfirmed: true }
  | { sessionRoot: string; folder: string; isConfirmed: false; reuses: number };

// The working copy's root stays put when a shell `cd` or a move of the session
// root goes deeper into the copy, and unlike `$.session.repo()` it names a linked
// worktree's own root. Outside a copy the session root holds the folder.
// Detection runs every VCS hook and Git, so a confirmed place stands while the
// session root stays the same, unless `isFindingAgain`. Detection rejects when
// the session's files are on another machine: a confirmed place for the same
// session root then stands, and otherwise the session root stands in until a
// later scan retries. `isLookedUp` tells whether detection ran.
export async function findTaskFolder(
  $: EngineInterface,
  earlier: FolderPlace | undefined,
  isFindingAgain: boolean,
): Promise<{ place: FolderPlace; isLookedUp: boolean }> {
  const sessionRoot = await $.session.root();
  const isSameRoot = earlier?.sessionRoot === sessionRoot;
  if (isSameRoot && !isFindingAgain) {
    if (earlier.isConfirmed) return { place: earlier, isLookedUp: false };
    if (earlier.reuses < MAX_REUSES) {
      return { place: { ...earlier, reuses: earlier.reuses + 1 }, isLookedUp: false };
    }
  }
  let copy;
  try {
    copy = await $.vcs.detect({ path: sessionRoot });
  } catch {
    if (isSameRoot && earlier.isConfirmed) return { place: earlier, isLookedUp: true };
    const folder = `${sessionRoot}/${TASK_FOLDER}`;
    return { place: { sessionRoot, folder, isConfirmed: false, reuses: 0 }, isLookedUp: true };
  }
  const folder = `${copy?.root ?? sessionRoot}/${TASK_FOLDER}`;
  return { place: { sessionRoot, folder, isConfirmed: true }, isLookedUp: true };
}

// Lists the task folder and reads each task file and source map, reusing an
// earlier reading while the file's size and modification time stay the same.
export async function readFolder(
  $: EngineInterface,
  folder: string,
  earlier: ReadonlyMap<string, Reading>,
): Promise<Listing> {
  const readings = new Map<string, Reading>();
  let entries;
  try {
    entries = await $.fs.list(folder);
  } catch {
    const isThere = await $.fs.exists(folder).catch(() => true);
    return isThere ? { isKnown: false } : { isKnown: true, readings };
  }
  const rereads: Promise<void>[] = [];
  for (const { name, kind, size, mtimeMs } of entries) {
    if (kind !== "file" || !isProgressFile(name)) continue;
    const known = earlier.get(name);
    if (known !== undefined && isReusable(known, size, mtimeMs)) {
      readings.set(name, { ...known, reuses: known.reuses + 1 });
      continue;
    }
    rereads.push(
      readText($, `${folder}/${name}`)
        .then((text): FileText => ({ isRead: true, text }))
        .catch((): FileText => ({ isRead: false }))
        .then((content) => {
          readings.set(name, { size, mtimeMs, content, reuses: 0 });
        }),
    );
  }
  await Promise.all(rereads);
  return { isKnown: true, readings };
}

function isReusable(known: Reading, size: number, mtimeMs: number): boolean {
  return (
    known.content.isRead &&
    known.size === size &&
    known.mtimeMs === mtimeMs &&
    known.reuses < MAX_REUSES
  );
}
