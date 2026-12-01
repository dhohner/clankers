// Reads a task file's frontmatter the way the to-agent-tasks validator accepts it.
// tests/frontmatter-cases.ts holds the cases both must agree on; a frontmatter
// that YAML would read differently from these rules counts as unreadable.

import { isTaskFile } from "./task-folder";

const TASK_STATES = ["pending", "running", "failed", "done"] as const;

type TaskState = (typeof TASK_STATES)[number];

export type Frontmatter = { state: TaskState; dependsOn: string[]; failure: string[] };

function isTaskState(value: string | undefined): value is TaskState {
  return TASK_STATES.some((state) => state === value);
}

// The lines between a leading `---` and the next one, and the lines after them.
export function splitFrontmatter(lines: string[]): {
  frontmatter: string[] | undefined;
  body: string[];
} {
  const end = lines[0] === "---" ? lines.indexOf("---", 1) : -1;
  if (end === -1) return { frontmatter: undefined, body: lines };
  return { frontmatter: lines.slice(1, end), body: lines.slice(end + 1) };
}

// The frontmatter's fields, or undefined when it is unreadable or breaks a rule.
export function parseFrontmatter(lines: string[]): Frontmatter | undefined {
  const fields = readFields(lines);
  if (fields === undefined) return undefined;
  const { state, dependsOn, failure } = fields;
  if (dependsOn === undefined || !isTaskState(state)) return undefined;
  if ((state === "failed") !== (failure !== undefined)) return undefined;
  if (new Set(dependsOn).size !== dependsOn.length || !dependsOn.every(isTaskFile)) {
    return undefined;
  }
  return { state, dependsOn, failure: failure ?? [] };
}

const KEYS = ["depends_on", "state", "failure"] as const;

type Key = (typeof KEYS)[number];

type Fields = { state?: string; dependsOn?: string[]; failure?: string[] };

const LIST_ITEM = /^\s*-\s+/;
const FAILURE_ITEM = /^ {2}- "((?:[^"\\]|\\["\\])*)"\s*$/;

// Hands out the frontmatter's lines in order, and a key's list items after its line.
class LineCursor {
  readonly #lines: string[];
  #at = 0;

  constructor(lines: string[]) {
    this.#lines = lines;
  }

  next(): string | undefined {
    return this.#lines[this.#at++];
  }

  // The next line when it is a `- ` list item, which it then consumes.
  takeItem(): string | undefined {
    const line = this.#lines[this.#at];
    if (line === undefined || !LIST_ITEM.test(line)) return undefined;
    this.#at += 1;
    return line;
  }
}

function readFields(lines: string[]): Fields | undefined {
  const fields: Fields = {};
  const seen = new Set<Key>();
  const cursor = new LineCursor(lines);
  for (let line = cursor.next(); line !== undefined; line = cursor.next()) {
    if (line.trim() === "") continue;
    const entry = keyAndValue(line);
    if (entry === undefined || seen.has(entry.key)) return undefined;
    seen.add(entry.key);
    switch (entry.key) {
      case "state":
        fields.state = unquote(entry.value);
        break;
      case "depends_on": {
        const dependsOn = readDependsOn(entry.value, cursor);
        if (dependsOn === undefined) return undefined;
        fields.dependsOn = dependsOn;
        break;
      }
      case "failure": {
        const failure = readFailure(entry.value, cursor);
        if (failure === undefined) return undefined;
        fields.failure = failure;
        break;
      }
    }
  }
  return fields;
}

function isKey(name: string): name is Key {
  return KEYS.some((key) => key === name);
}

// A `key: value` line of a known key at the start of the line.
function keyAndValue(line: string): { key: Key; value: string } | undefined {
  const colon = line.indexOf(":");
  if (colon === -1 || /^\s/.test(line)) return undefined;
  const key = line.slice(0, colon).trim();
  const raw = line.slice(colon + 1);
  if (!isKey(key)) return undefined;
  // YAML reads `state:pending` as one plain scalar, not as a key and a value.
  if (raw !== "" && !/^\s/.test(raw)) return undefined;
  return { key, value: raw.trim() };
}

// `depends_on` as an inline `[a, b]` list or a block list of at least one item.
function readDependsOn(value: string, cursor: LineCursor): string[] | undefined {
  if (value.startsWith("[") && value.endsWith("]")) {
    const inner = value.slice(1, -1).trim();
    return inner === "" ? [] : inner.split(",").map(unquote);
  }
  if (value !== "") return undefined;
  const items: string[] = [];
  let indent: string | undefined;
  for (let item = cursor.takeItem(); item !== undefined; item = cursor.takeItem()) {
    // YAML would fold a deeper item into the previous file name.
    const lead = leadingSpace(item);
    if (lead.includes("\t") || (indent !== undefined && lead !== indent)) return undefined;
    indent = lead;
    items.push(unquote(item.trim().slice(1)));
  }
  return items.length === 0 ? undefined : items;
}

// `failure` as a block list of at least one double-quoted, nonblank item.
function readFailure(value: string, cursor: LineCursor): string[] | undefined {
  if (value !== "") return undefined;
  const items: string[] = [];
  for (let item = cursor.takeItem(); item !== undefined; item = cursor.takeItem()) {
    const quoted = FAILURE_ITEM.exec(item)?.[1];
    if (quoted === undefined || quoted.trim() === "") return undefined;
    items.push(quoted.replace(/\\(["\\])/g, "$1"));
  }
  return items.length === 0 ? undefined : items;
}

function unquote(value: string): string {
  const trimmed = value.trim();
  const isQuoted = trimmed.length >= 2 && trimmed[0] === trimmed.at(-1) && /^["']/.test(trimmed);
  return isQuoted ? trimmed.slice(1, -1) : trimmed;
}

function leadingSpace(line: string): string {
  return line.slice(0, line.length - line.trimStart().length);
}
