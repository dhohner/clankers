import { parseFrontmatter, splitFrontmatter } from "./frontmatter";
import type { Frontmatter } from "./frontmatter";
import { firstHeading, linesOf } from "./markdown";
import type { FileText } from "./task-folder";

// A task file as the pane shows it. An invalid task has no frontmatter fields,
// as its frontmatter is missing or unreadable or its read failed.
export type Task = { file: string; title: string } & (
  | ({ isValid: true } & Frontmatter)
  | { isValid: false }
);

export function parseTask(file: string, content: FileText): Task {
  const { frontmatter, body } = splitFrontmatter(content.isRead ? linesOf(content.text) : []);
  const title = firstHeading(body) || file;
  const parsed = frontmatter === undefined ? undefined : parseFrontmatter(frontmatter);
  if (parsed === undefined) return { file, title, isValid: false };
  return { file, title, isValid: true, ...parsed };
}
