import type { DrawnGroup } from "./draw-groups";

// The drawn cards and the first list line of each, in list order.
export type CardLayout = { drawn: DrawnGroup[]; starts: number[] };

export function cardLayout(drawn: DrawnGroup[]): CardLayout {
  let next = 0;

  return { drawn, starts: drawn.map(({ lines }) => (next += lines.length) - lines.length) };
}

// The key of the group whose title shows on a panel row, for a list that shows its lines from line
// `top`. The list's rows go from 1, below the panel's own title row. Pi sends the panel only clicks
// inside it, so the row needs no check against the panel's height.
export function titleAt({ drawn, starts }: CardLayout, top: number, row: number) {
  if (row < 1 || starts.length === 0) return undefined;
  const line = top + row - 1;

  // The last card that starts at or above the line, or the first card for a line above it.
  const at = Math.max(
    0,
    starts.findLastIndex((start) => start <= line),
  );

  const { key, titleRows } = drawn[at]!;
  const offset = line - starts[at]!;

  return offset >= 1 && offset <= titleRows ? key : undefined;
}
