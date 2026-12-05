// The measures of a group's tape and done count, which the Claude Code pane and the Pi panel share.

import type { TaskGroup } from "../../types";

// The columns before a tape and a task row inside the card.
export const INDENT = 2;
// The columns a task row's mark takes before its title.
export const MARK_COLUMN = 2;
// The columns between a tape and its done count.
export const COUNT_GAP = 1;
// The columns a card's border and padding take on each side.
export const CARD_EDGE = 2;

export function doneCount(group: TaskGroup): string {
  return `${group.done}/${group.rows.length}`;
}

// The width of the widest done count, which every card gives its count.
export function countWidth(groups: TaskGroup[]): number {
  return Math.max(
    0,
    ...groups.flatMap((group) => (group.isUnreadable ? [] : [doneCount(group).length])),
  );
}

// The columns a tape gets in a card `cardColumns` wide, so that every done count ends in one column.
export function tapeColumns(cardColumns: number, countColumns: number): number {
  return cardColumns - CARD_EDGE * 2 - INDENT - countColumns - COUNT_GAP;
}

// Splits `columns` among `count` segments, the first ones a column wider when
// it does not divide evenly, with a one column gap between segments where
// there is room for it.
export function segmentWidths(count: number, columns: number): { widths: number[]; gap: number } {
  if (count === 0 || columns <= 0) return { widths: [], gap: 0 };
  if (count > columns) return { widths: Array<number>(columns).fill(1), gap: 0 };
  const gap = count * 2 - 1 <= columns ? 1 : 0;
  const room = columns - gap * (count - 1);
  const base = Math.floor(room / count);
  const extra = room - base * count;
  return { widths: Array.from({ length: count }, (_, at) => base + (at < extra ? 1 : 0)), gap };
}
