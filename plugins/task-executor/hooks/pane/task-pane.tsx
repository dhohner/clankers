import type { ElementTable } from "claude-code";

import type { TaskGroup } from "../../types";
import { NO_TASKS_MESSAGE } from "../progress/task-folder";
import { isOpen } from "../state";
import type { OpenChoices } from "../state";
import { GroupCard } from "./group-card";
import { countWidth } from "./tape";

type TaskPaneProps = {
  ui: ElementTable;
  groups: TaskGroup[];
  openChoices: OpenChoices;
  bodyColumns: number;
  onToggle: (key: string) => Promise<void>;
};

export function TaskPane({ ui, groups, openChoices, bodyColumns, onToggle }: TaskPaneProps) {
  const { Box, Text } = ui;
  if (groups.length === 0) {
    return <Text dimColor>{NO_TASKS_MESSAGE}</Text>;
  }
  const countColumns = countWidth(groups);
  return (
    <Box flexDirection="column" rowGap={1}>
      {groups.map((group) => (
        <GroupCard
          ui={ui}
          group={group}
          isOpen={isOpen(group, openChoices)}
          bodyColumns={bodyColumns}
          countColumns={countColumns}
          onToggle={() => onToggle(group.key)}
        />
      ))}
    </Box>
  );
}
