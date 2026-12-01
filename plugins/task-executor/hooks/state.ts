// The session values the scanner writes and the pane reads, and every read and
// write of them. `claude plugin validate` lists a module's values only from
// `read` and `update` calls in the file that declares the atom, so all access
// stays here.
//
// Their types are declared in types/index.d.ts. A stored value outlives a
// reload, so change a `shape` tag whenever its value's type changes: the new
// code then declines what an earlier version stored.

import { atom, read, update } from "claude-code";
import type { EngineInterface } from "claude-code";

import type { TaskGroup, TaskProgress } from "../types";

const progress = atom(
  { plugin: "task-executor", key: "progress" } as const,
  { groups: [] } as TaskProgress,
  { shape: "progress-2" },
);

// The groups the person opened or closed, by group key.
const openChoices = atom(
  { plugin: "task-executor", key: "toggles" } as const,
  {} as Record<string, boolean>,
  { shape: "toggles-1" },
);

export type OpenChoices = Record<string, boolean>;

export function readProgress($: EngineInterface): Promise<TaskProgress> {
  return read($, progress);
}

export function updateProgress(
  $: EngineInterface,
  next: (stored: TaskProgress) => TaskProgress,
): Promise<unknown> {
  return update($, progress, next);
}

export function readOpenChoices($: EngineInterface): Promise<OpenChoices> {
  return read($, openChoices);
}

// A group the person has not toggled is open while a task in it runs or failed.
export function isOpen(group: TaskGroup, chosen: OpenChoices): boolean {
  return chosen[group.key] ?? group.hasActivity;
}

export async function toggle($: EngineInterface, key: string): Promise<void> {
  const group = (await read($, progress)).groups.find((one) => one.key === key);
  if (group === undefined) return;
  await update($, openChoices, (chosen) => ({ ...chosen, [key]: !isOpen(group, chosen) }));
}
