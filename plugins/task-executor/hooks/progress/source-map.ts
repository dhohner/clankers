import { linesOf, tableCells } from "./markdown";

// A spec's source map: its title and the task files its table names, in table
// order and with repeats.
type SourceMap = { title: string; tasks: string[] };

// Only the `Tasks` column of the first table that has one names tasks, each
// file name in backticks.
export function parseSourceMap(file: string, text: string): SourceMap {
  const lines = linesOf(text);
  const title = /^# Source map: (.+)$/m.exec(text)?.[1]?.trim() ?? file;
  const header = lines.findIndex(
    (line) => line.trim().startsWith("|") && tableCells(line).includes("Tasks"),
  );
  if (header === -1) return { title, tasks: [] };
  const column = tableCells(lines[header] ?? "").indexOf("Tasks");
  const tasks: string[] = [];
  // The row after the header is the table's delimiter row.
  for (const line of lines.slice(header + 2)) {
    if (!line.trim().startsWith("|")) break;
    const cell = tableCells(line)[column] ?? "";
    tasks.push(...[...cell.matchAll(/`([^`]+)`/g)].map(([, name = ""]) => name));
  }
  return { title, tasks };
}
