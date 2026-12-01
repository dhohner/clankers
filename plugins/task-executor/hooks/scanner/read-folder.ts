import type { EngineInterface } from "claude-code";

import { TASK_FOLDER, isSourceMapFile, isTaskFile } from "../progress/task-folder";
import type { FileText } from "../progress/task-folder";
import { readText } from "./read-text";
import { MAX_REUSES } from "./timing";

// One file's content, with the listing's size and modification time at its
// read and the number of scans since then that reused it.
export type Reading = { size: number; mtimeMs: number; content: FileText; reuses: number };

// What the folder holds. A missing folder holds nothing, while a failed listing
// of a folder that still exists, or may, leaves its contents unknown.
type Listing = { isKnown: true; readings: Map<string, Reading> } | { isKnown: false };

// Lists the task folder and reads each task file and source map, reusing an
// earlier reading while the file's size and modification time stay the same.
export async function readFolder(
  $: EngineInterface,
  earlier: ReadonlyMap<string, Reading>,
): Promise<Listing> {
  const readings = new Map<string, Reading>();
  // The project root stays put when a shell `cd` moves the working directory.
  const folder = `${await $.session.root()}/${TASK_FOLDER}`;
  let entries;
  try {
    entries = await $.fs.list(folder);
  } catch {
    const isThere = await $.fs.exists(folder).catch(() => true);
    return isThere ? { isKnown: false } : { isKnown: true, readings };
  }
  const rereads: Promise<void>[] = [];
  for (const { name, kind, size, mtimeMs } of entries) {
    if (kind !== "file" || !(isTaskFile(name) || isSourceMapFile(name))) continue;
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
