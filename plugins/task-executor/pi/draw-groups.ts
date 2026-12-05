import type { Theme, ThemeColor } from "@earendil-works/pi-coding-agent";
import {
  replaceControlCharacters,
  truncateToWidth,
  visibleWidth,
  wrapTextWithAnsi,
} from "@earendil-works/pi-tui";

import { MARKS, cardColor } from "../hooks/pane/marks";
import type { MarkColor } from "../hooks/pane/marks";
import {
  CARD_EDGE,
  COUNT_GAP,
  INDENT as INDENT_COLUMNS,
  MARK_COLUMN,
  countWidth,
  doneCount,
  segmentWidths,
  tapeColumns,
} from "../hooks/pane/tape";
import type { TaskGroup, TaskRow } from "../types";

const COLORS: Record<MarkColor, ThemeColor> = {
  success: "success",
  warning: "warning",
  error: "error",
  suggestion: "accent",
  inactive: "muted",
};

const INDENT = " ".repeat(INDENT_COLUMNS);

// One card per group, as the Claude Code pane draws them.
export function drawGroups(groups: TaskGroup[], theme: Theme, width: number): string[] {
  const countColumns = countWidth(groups);
  const columns = Math.max(1, width - CARD_EDGE * 2);
  const tapeWidth = tapeColumns(width, countColumns);

  return groups.flatMap((group) => {
    const tape = group.isUnreadable
      ? theme.fg("error", "unreadable")
      : `${drawTape(group, theme, tapeWidth)}${" ".repeat(COUNT_GAP)}${theme.fg("dim", doneCount(group).padStart(countColumns))}`;

    const lines = [
      ...wrapTextWithAnsi(
        `${theme.bold(replaceControlCharacters(group.title))} ${theme.fg("dim", group.hasActivity ? "▾" : "▸")}`,
        columns,
      ),
      INDENT + tape,
      ...(group.hasActivity ? group.rows.flatMap((row) => drawRow(row, theme, columns)) : []),
    ];

    return drawCard(lines, theme, COLORS[cardColor(group)], columns);
  });
}

function drawCard(lines: string[], theme: Theme, color: ThemeColor, columns: number): string[] {
  const edge = theme.fg(color, "│");
  const rule = "─".repeat(columns + 2);

  return [
    theme.fg(color, `╭${rule}╮`),
    ...lines.map((line) => `${edge} ${truncateToWidth(line, columns, "…", true)} ${edge}`),
    theme.fg(color, `╰${rule}╯`),
  ];
}

// One segment per task in row order, padded to `columns`.
function drawTape(group: TaskGroup, theme: Theme, columns: number): string {
  const { widths, gap } = segmentWidths(group.rows.length, columns);

  const segments = widths.map((width, at) => {
    const mark = MARKS[group.rows[at]!.marker];

    return theme.fg(COLORS[mark.color], (mark.isHeavy ? "━" : "─").repeat(width));
  });

  // The segments fill the columns, so only a group without tasks is padded.
  return segments.join(" ".repeat(gap)).padEnd(columns);
}

function drawRow(row: TaskRow, theme: Theme, columns: number): string[] {
  const mark = MARKS[row.marker];
  const lead = `${INDENT}${theme.fg(COLORS[mark.color], mark.glyph)} `;
  const title = styled(replaceControlCharacters(row.title), mark.title, theme);

  return [
    // A card cuts a line that is too long for it.
    ...(mark.wrap === "wrap" ? hang(lead, title, columns) : [lead + title]),
    ...row.failure.flatMap((item) =>
      hang(
        `${INDENT}${" ".repeat(MARK_COLUMN)}${theme.fg("error", "╰")} `,
        theme.fg("error", replaceControlCharacters(item)),
        columns,
      ),
    ),
  ];
}

function styled(text: string, style: "dim" | "bold" | "plain", theme: Theme): string {
  if (style === "dim") return theme.fg("dim", text);

  return style === "bold" ? theme.bold(text) : text;
}

// The text wrapped under itself after a lead on its first line.
function hang(lead: string, text: string, columns: number): string[] {
  const indent = visibleWidth(lead);

  return wrapTextWithAnsi(text, Math.max(1, columns - indent)).map(
    (line, at) => (at === 0 ? lead : " ".repeat(indent)) + line,
  );
}
