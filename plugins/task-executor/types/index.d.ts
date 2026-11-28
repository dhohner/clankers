export type TaskMarker = "done" | "running" | "failed" | "ready" | "waiting" | "invalid";

export type TaskRow = {
  file: string;
  title: string;
  marker: TaskMarker;
  failure: string[];
};

export type TaskGroup = {
  key: string;
  title: string;
  rows: TaskRow[];
  done: number;
  hasActivity: boolean;
  // The source map's read failed, so its tasks are unknown and `rows` is empty.
  isUnreadable: boolean;
};

export type TaskProgress = { groups: TaskGroup[] };

declare module "claude-code" {
  interface PluginState {
    "task-executor": {
      progress: Shaped<TaskProgress>;
      toggles: Shaped<Record<string, boolean>>;
    };
  }
}
