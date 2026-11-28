import type { TaskGroup, TaskMarker, TaskProgress, TaskRow } from "../types";

// The task file pattern of the to-agent-tasks contract.
const TASK_FILE = /^(\d{2,})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const SOURCE_MAP_FILE = /^source-map-.+\.md$/;
// No source map file is named so, as each starts with `source-map-`.
const OTHER_GROUP = "other-tasks";

// A file's lines, which CRLF, CR, or LF ends, as the validator splits them.
function linesOf(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

export function isTaskFile(name: string): boolean {
  return TASK_FILE.test(name);
}

export function isSourceMapFile(name: string): boolean {
  return SOURCE_MAP_FILE.test(name);
}

const STATES = ["pending", "running", "failed", "done"] as const;
type TaskState = (typeof STATES)[number];

// `invalid` stands for missing frontmatter, or one the validator rejects,
// which includes a missing or unknown `state`.
type Task = {
  file: string;
  title: string;
  state: TaskState | "invalid";
  dependsOn: string[];
  failure: string[];
};

// Splits a `---` line on line 1 through the next `---` line from the body.
function splitFrontmatter(lines: string[]): { frontmatter: string[] | undefined; body: string[] } {
  const end = lines[0] === "---" ? lines.indexOf("---", 1) : -1;
  if (end === -1) return { frontmatter: undefined, body: lines };
  return { frontmatter: lines.slice(1, end), body: lines.slice(end + 1) };
}

// The frontmatter of a task file the to-agent-tasks validator accepts. The
// parser below follows its `parse_frontmatter` and the entry checks of its
// `check_edges`; test/frontmatter-cases.ts holds examples both agree on.
type Frontmatter = { state: TaskState; dependsOn: string[]; failure: string[] };

const KEYS = ["depends_on", "state", "failure"];
const LIST_ITEM = /^\s*-\s+/;
// One double-quoted string, indented two spaces, where a backslash escapes only `"` and `\`.
const FAILURE_ITEM = /^ {2}- "((?:[^"\\]|\\["\\])*)"\s*$/;

// Strips one pair of matching single or double quotes, as the validator does.
function unquote(value: string): string {
  const trimmed = value.trim();
  const isQuoted = trimmed.length >= 2 && trimmed[0] === trimmed.at(-1) && /^["']/.test(trimmed);
  return isQuoted ? trimmed.slice(1, -1) : trimmed;
}

function leadingSpace(line: string): string {
  return line.slice(0, line.length - line.trimStart().length);
}

// The lines between the frontmatter fences, or undefined for any form the
// validator rejects.
function parseFrontmatter(lines: string[]): Frontmatter | undefined {
  const seen = new Set<string>();
  let state: string | undefined;
  let failure: string[] | undefined;
  const dependsOn: string[] = [];
  let index = 0;
  // Takes each following list item line, as the validator reads a block list.
  const takeItem = () =>
    index < lines.length && LIST_ITEM.test(lines[index] ?? "") ? lines[index++] : undefined;
  while (index < lines.length) {
    const line = lines[index++] ?? "";
    if (line.trim() === "") continue;
    const colon = line.indexOf(":");
    const key = line.slice(0, colon).trim();
    const raw = line.slice(colon + 1);
    if (colon === -1 || /^\s/.test(line) || !KEYS.includes(key) || seen.has(key)) return undefined;
    seen.add(key);
    // YAML reads `state:pending` as one plain scalar, not as a key and a value.
    if (raw !== "" && !/^\s/.test(raw)) return undefined;
    const value = raw.trim();
    if (key === "state") {
      state = unquote(value);
      continue;
    }
    if (key === "failure") {
      if (value !== "") return undefined;
      failure = [];
      for (let item = takeItem(); item !== undefined; item = takeItem()) {
        const quoted = FAILURE_ITEM.exec(item)?.[1];
        if (quoted === undefined || quoted.trim() === "") return undefined;
        failure.push(quoted.replace(/\\(["\\])/g, "$1"));
      }
      if (failure.length === 0) return undefined;
      continue;
    }
    if (value.startsWith("[") && value.endsWith("]")) {
      const inner = value.slice(1, -1).trim();
      if (inner !== "") dependsOn.push(...inner.split(",").map(unquote));
      continue;
    }
    if (value !== "") return undefined;
    let indent: string | undefined;
    for (let item = takeItem(); item !== undefined; item = takeItem()) {
      // YAML would fold a deeper item into the previous file name.
      const lead = leadingSpace(item);
      if (lead.includes("\t") || (indent !== undefined && lead !== indent)) return undefined;
      indent = lead;
      dependsOn.push(unquote(item.trim().slice(1)));
    }
    if (indent === undefined) return undefined;
  }
  if (!seen.has("depends_on") || !STATES.includes(state as TaskState)) return undefined;
  if ((state === "failed") !== (failure !== undefined)) return undefined;
  if (new Set(dependsOn).size !== dependsOn.length || !dependsOn.every(isTaskFile)) {
    return undefined;
  }
  return { state: state as TaskState, dependsOn, failure: failure ?? [] };
}

const FENCE = /^\s*(`{3,}|~{3,})(.*)$/;

// The first `# ` heading outside fenced code, as the validator reads fences:
// only a fence of the same marker, at least as long and without an info
// string, closes one.
function firstHeading(lines: string[]): string | undefined {
  let opening: string | undefined;
  for (const line of lines) {
    const fence = FENCE.exec(line);
    if (opening === undefined) {
      if (fence !== null) opening = fence[1];
      else if (line.startsWith("# ")) return line.slice(2).trim();
      continue;
    }
    const marker = fence?.[1] ?? "";
    const closes =
      marker[0] === opening[0] && marker.length >= opening.length && !fence?.[2]?.trim();
    if (closes) opening = undefined;
  }
  return undefined;
}

function parseTask(file: string, text: string | undefined): Task {
  const { frontmatter, body } = splitFrontmatter(text === undefined ? [] : linesOf(text));
  const title = firstHeading(body) || file;
  const parsed = frontmatter === undefined ? undefined : parseFrontmatter(frontmatter);
  if (parsed === undefined) return { file, title, state: "invalid", dependsOn: [], failure: [] };
  return { file, title, ...parsed };
}

type SourceMap = { title: string; tasks: string[] };

// The cells of a Markdown table row, split on pipes a backslash does not escape.
function cellsOf(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());
}

function parseSourceMap(file: string, text: string): SourceMap {
  const lines = linesOf(text);
  const title = /^# Source map: (.+)$/m.exec(text)?.[1]?.trim() ?? file;
  const header = lines.findIndex(
    (line) => line.trim().startsWith("|") && cellsOf(line).includes("Tasks"),
  );
  if (header === -1) return { title, tasks: [] };
  const column = cellsOf(lines[header] ?? "").indexOf("Tasks");
  const tasks: string[] = [];
  // The separator row follows the header; the table ends at its first non-row line.
  for (const line of lines.slice(header + 2)) {
    if (!line.trim().startsWith("|")) break;
    const cell = cellsOf(line)[column] ?? "";
    tasks.push(...[...cell.matchAll(/`([^`]+)`/g)].map(([, name = ""]) => name));
  }
  return { title, tasks };
}

function markerOf(task: Task, tasks: ReadonlyMap<string, Task>): TaskMarker {
  if (task.state !== "pending") return task.state;
  const isReady = task.dependsOn.every((file) => tasks.get(file)?.state === "done");
  return isReady ? "ready" : "waiting";
}

function rowOf(task: Task, tasks: ReadonlyMap<string, Task>): TaskRow {
  return {
    file: task.file,
    title: task.title,
    marker: markerOf(task, tasks),
    failure: task.failure,
  };
}

function groupOf(key: string, title: string, rows: TaskRow[]): TaskGroup {
  const done = rows.filter((row) => row.marker === "done").length;
  const hasActivity = rows.some((row) => row.marker === "running" || row.marker === "failed");
  return { key, title, rows, done, hasActivity, isUnreadable: false };
}

/**
 * Builds the pane's groups from the folder's listed files and their text, by
 * file name; undefined text is a file whose read failed. Such a task file
 * shows an invalid row, and such a source map an unreadable group under its
 * file name, whose tasks are unknown.
 */
export function buildProgress(files: ReadonlyMap<string, string | undefined>): TaskProgress {
  const names = [...files.keys()].toSorted();
  const tasks = new Map(
    names.filter(isTaskFile).map((name) => [name, parseTask(name, files.get(name))] as const),
  );
  const groups = names.filter(isSourceMapFile).map((name) => {
    const text = files.get(name);
    if (text === undefined) return { ...groupOf(name, name, []), isUnreadable: true };
    const map = parseSourceMap(name, text);
    const rows = [...new Set(map.tasks)]
      .filter((file) => tasks.has(file))
      .toSorted()
      .map((file) => rowOf(tasks.get(file)!, tasks));
    return groupOf(name, map.title, rows);
  });
  const named = new Set(groups.flatMap((group) => group.rows.map((row) => row.file)));
  const others = [...tasks.values()]
    .filter((one) => !named.has(one.file))
    .map((one) => rowOf(one, tasks));
  if (others.length > 0) groups.push(groupOf(OTHER_GROUP, "Other tasks", others));
  return { groups };
}
