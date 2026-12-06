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

const MARKER = "▶";

// A group's card in its color, whose title takes the rows from 1 up to and including `titleRows`.
export type DrawnGroup = { key: string; lines: string[]; titleRows: number; color: ThemeColor };

// Draws one group's card, as the Claude Code pane draws it, with no group marked as selected. The
// done counts of all `groups` end in one column, so a card drawn again lines up with the others.
export function cardDrawer(
  groups: TaskGroup[],
  theme: Theme,
  width: number,
): (group: TaskGroup, isOpen: boolean) => DrawnGroup {
  const countColumns = countWidth(groups);
  const columns = cardColumns(width);
  const tapeWidth = tapeColumns(width, countColumns);

  return (group, open) => {
    const tape = group.isUnreadable
      ? theme.fg("error", "unreadable")
      : `${drawTape(group, theme, tapeWidth)}${" ".repeat(COUNT_GAP)}${theme.fg("dim", doneCount(group).padStart(countColumns))}`;

    const color = COLORS[cardColor(group)];
    const title = drawTitle(group, theme, width, open, false, color);
    const edge = theme.fg(color, "│");
    const rule = "─".repeat(columns + 2);

    const body = [
      INDENT + tape,
      ...(open ? group.rows.flatMap((row) => drawRow(row, theme, columns)) : []),
    ];

    return {
      key: group.key,
      lines: [
        theme.fg(color, `╭${rule}╮`),
        ...title,
        ...body.map((line) => edged(line, edge, edge, columns)),
        theme.fg(color, `╰${rule}╯`),
      ],
      titleRows: title.length,
      color,
    };
  };
}

// The title rows of a group's card between its edges in the card's color. The selected title shows in inverse video,
// which a terminal without styles leaves out, so there a marker takes the place of the left edge of
// each title row.
export function drawTitle(
  group: TaskGroup,
  theme: Theme,
  width: number,
  isOpen: boolean,
  isSelected: boolean,
  color: ThemeColor,
): string[] {
  const columns = cardColumns(width);
  const name = replaceControlCharacters(group.title);
  const shown = isSelected ? theme.inverse(name) : name;
  const edge = theme.fg(color, "│");
  const lead = isSelected && shown === name ? MARKER : edge;

  return wrapTextWithAnsi(
    `${theme.bold(shown)} ${theme.fg("dim", isOpen ? "▾" : "▸")}`,
    columns,
  ).map((line) => edged(line, lead, edge, columns));
}

const cardColumns = (width: number) => Math.max(1, width - CARD_EDGE * 2);

function edged(line: string, left: string, right: string, columns: number): string {
  return `${left} ${truncateToWidth(line, columns, "…", true)} ${right}`;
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
