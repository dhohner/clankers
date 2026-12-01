// The few Markdown readings the task files and source maps need.

export function linesOf(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

const FENCE = /^\s*(`{3,}|~{3,})(.*)$/;

// The text of the first `# ` heading outside fenced code.
export function firstHeading(lines: string[]): string | undefined {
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

// The trimmed cells of a table row, split at each pipe without a backslash before it.
export function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());
}
