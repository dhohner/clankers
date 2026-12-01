// One group's card. The tests find its parts by their keys (`group:`, `tape:`)
// and by child order, so the card's children stay one flat list: the header,
// the tape, then each task row followed by its failure items.

import type { ElementTable } from "claude-code";

import type { TaskGroup, TaskRow } from "../../types";
import { MARKS, cardColor } from "./marks";

const INDENT = 2;
const MARK_COLUMN = 2;
const COUNT_GAP = 1;
const CARD_PADDING = 1;
// The columns a card's border and padding take on each side.
const CARD_EDGE = 1 + CARD_PADDING;
const NO_BREAK_SPACE = " ";

export function doneCount(group: TaskGroup): string {
  return `${group.done}/${group.rows.length}`;
}

type GroupCardProps = {
  ui: ElementTable;
  group: TaskGroup;
  isOpen: boolean;
  bodyColumns: number;
  // The width every card gives its count, so that all tapes end in one column.
  countColumns: number;
  onToggle: () => Promise<void>;
};

export function GroupCard({
  ui,
  group,
  isOpen,
  bodyColumns,
  countColumns,
  onToggle,
}: GroupCardProps) {
  const { Box, Button, Text } = ui;
  const tapeColumns = bodyColumns - CARD_EDGE * 2 - INDENT - countColumns - COUNT_GAP;
  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={cardColor(group)}
      paddingX={CARD_PADDING}
    >
      <Button key={`group:${group.key}`} plain onPress={onToggle}>
        <Text bold>{group.title}</Text>
        {NO_BREAK_SPACE}
        <Text dimColor>{isOpen ? "▾" : "▸"}</Text>
      </Button>
      <Tape ui={ui} group={group} columns={tapeColumns} countColumns={countColumns} />
      {isOpen &&
        group.rows.flatMap((row) => [
          <TaskLine ui={ui} row={row} />,
          ...row.failure.map((item) => <FailureLine ui={ui} item={item} />),
        ])}
    </Box>
  );
}

type TapeProps = { ui: ElementTable; group: TaskGroup; columns: number; countColumns: number };

// One segment per task in row order, then the done count. When the tape has
// fewer columns than the group has tasks, it shows the first tasks.
function Tape({ ui, group, columns, countColumns }: TapeProps) {
  const { Box, Text } = ui;
  const { widths, gap } = segmentWidths(group.rows.length, columns);
  return (
    <Box key={`tape:${group.key}`} flexDirection="row" paddingLeft={INDENT} columnGap={COUNT_GAP}>
      <Box key={`segments:${group.key}`} flexDirection="row" columnGap={gap}>
        {widths.map((width, at) => {
          const mark = MARKS[group.rows[at]!.marker];
          return (
            <Text color={mark.color} dimColor={!mark.isHeavy}>
              {(mark.isHeavy ? "━" : "─").repeat(width)}
            </Text>
          );
        })}
      </Box>
      {group.isUnreadable ? (
        <Text color="error">unreadable</Text>
      ) : (
        <Box width={countColumns} flexShrink={0} justifyContent="flex-end">
          <Text dimColor>{doneCount(group)}</Text>
        </Box>
      )}
    </Box>
  );
}

// Splits `columns` among `count` segments, the first ones a column wider when
// it does not divide evenly, with a one column gap between segments where
// there is room for it.
function segmentWidths(count: number, columns: number): { widths: number[]; gap: number } {
  if (count === 0 || columns <= 0) return { widths: [], gap: 0 };
  if (count > columns) return { widths: Array<number>(columns).fill(1), gap: 0 };
  const gap = count * 2 - 1 <= columns ? 1 : 0;
  const room = columns - gap * (count - 1);
  const base = Math.floor(room / count);
  const extra = room - base * count;
  return { widths: Array.from({ length: count }, (_, at) => base + (at < extra ? 1 : 0)), gap };
}

function TaskLine({ ui, row }: { ui: ElementTable; row: TaskRow }) {
  const { Box, Text } = ui;
  const mark = MARKS[row.marker];
  return (
    <Box flexDirection="row" paddingLeft={INDENT}>
      <Box width={MARK_COLUMN} flexShrink={0}>
        <Text color={mark.color}>{mark.glyph}</Text>
      </Box>
      <Text dimColor={mark.title === "dim"} bold={mark.title === "bold"} wrap={mark.wrap}>
        {row.title}
      </Text>
    </Box>
  );
}

// A failure item starts under its task's title.
function FailureLine({ ui, item }: { ui: ElementTable; item: string }) {
  const { Box, Text } = ui;
  return (
    <Box flexDirection="row" paddingLeft={INDENT + MARK_COLUMN}>
      <Box width={MARK_COLUMN} flexShrink={0}>
        <Text color="error">╰</Text>
      </Box>
      <Text color="error">{item}</Text>
    </Box>
  );
}
