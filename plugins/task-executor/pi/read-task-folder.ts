import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";

import { isProgressFile } from "../hooks/progress/task-folder";
import type { FileText } from "../hooks/progress/task-folder";

// The names of the task files and source maps in a folder. A missing folder holds none, while a
// failed listing of a folder that still exists leaves them unknown, hence undefined.
export async function listTaskFolder(folder: string): Promise<string[] | undefined> {
  let entries;

  try {
    entries = await readdir(folder, { withFileTypes: true });
  } catch {
    return (await isMissing(folder)) ? [] : undefined;
  }

  return entries
    .filter((entry) => entry.isFile() && isProgressFile(entry.name))
    .map((entry) => entry.name);
}

// The text of each task file and source map by file name, of `listed` when a caller has listed the
// folder already. Undefined when the folder's listing fails, as for listTaskFolder.
export async function readTaskFolder(
  folder: string,
  listed?: readonly string[],
): Promise<Map<string, FileText> | undefined> {
  const names = listed ?? (await listTaskFolder(folder));

  if (names === undefined) return undefined;

  return new Map(
    await Promise.all(
      names.map(async (name) => [name, await readText(join(folder, name))] as const),
    ),
  );
}

async function isMissing(folder: string): Promise<boolean> {
  try {
    await stat(folder);

    return false;
  } catch (error) {
    return (
      error instanceof Error &&
      "code" in error &&
      (error.code === "ENOENT" || error.code === "ENOTDIR")
    );
  }
}

async function readText(path: string): Promise<FileText> {
  try {
    // Unlike Node's "utf8" encoding, TextDecoder drops a byte order mark, as in Claude Code.
    return { isRead: true, text: new TextDecoder().decode(await readFile(path)) };
  } catch {
    return { isRead: false };
  }
}
