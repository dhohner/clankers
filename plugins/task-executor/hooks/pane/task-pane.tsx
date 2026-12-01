import type { ElementTable } from "claude-code";

import type { TaskGroup } from "../../types";
import { TASK_FOLDER } from "../progress/task-folder";
import { isOpen } from "../state";
import type { OpenChoices } from "../state";
import { GroupCard, doneCount } from "./group-card";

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
    return <Text dimColor>No agent tasks in {TASK_FOLDER}/</Text>;
  }
  const countColumns = Math.max(
    0,
    ...groups.filter((group) => !group.isUnreadable).map((group) => doneCount(group).length),
  );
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
