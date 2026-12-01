// What the task folder holds: where it is, which of its files the pane reads,
// and what reading one of them gave.

// The folder under the session's project root.
export const TASK_FOLDER = "action-items/agent-tasks";

const TASK_FILE = /^(\d{2,})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const SOURCE_MAP_FILE = /^source-map-.+\.md$/;

export function isTaskFile(name: string): boolean {
  return TASK_FILE.test(name);
}

export function isSourceMapFile(name: string): boolean {
  return SOURCE_MAP_FILE.test(name);
}

export type FileText = { isRead: true; text: string } | { isRead: false };
