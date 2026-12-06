// What the task folder holds: where it is, which of its files the pane reads,
// and what reading one of them gave.

// The folder's path relative to a root, which each caller chooses.
export const TASK_FOLDER = "action-items/agent-tasks";

export const NO_TASKS_MESSAGE = `No agent tasks in ${TASK_FOLDER}/`;

const TASK_FILE = /^(\d{2,})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const SOURCE_MAP_FILE = /^source-map-.+\.md$/;

export function isTaskFile(name: string): boolean {
  return TASK_FILE.test(name);
}

export function isSourceMapFile(name: string): boolean {
  return SOURCE_MAP_FILE.test(name);
}

// The files whose text makes up progress.
export function isProgressFile(name: string): boolean {
  return isTaskFile(name) || isSourceMapFile(name);
}

export type FileText = { isRead: true; text: string } | { isRead: false };

// Whether both hold the same files with the same text, where `contentOf` gives an entry's text.
export function isSameFiles<Entry>(
  earlier: ReadonlyMap<string, Entry>,
  latest: ReadonlyMap<string, Entry>,
  contentOf: (entry: Entry) => FileText,
): boolean {
  if (earlier.size !== latest.size) return false;
  const textOf = (entry: Entry) => {
    const content = contentOf(entry);
    return content.isRead ? content.text : undefined;
  };
  for (const [name, entry] of latest) {
    const known = earlier.get(name);
    if (known === undefined || textOf(known) !== textOf(entry)) return false;
  }
  return true;
}
