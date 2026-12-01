// Turns the task folder's files into the groups the pane draws. Pure: the
// scanner reads the files, and this module only reads their text.

import type { TaskGroup, TaskMarker, TaskProgress, TaskRow } from "../../types";
import { parseSourceMap } from "./source-map";
import { parseTask } from "./task";
import type { Task } from "./task";
import { isSourceMapFile, isTaskFile } from "./task-folder";
import type { FileText } from "./task-folder";

const OTHER_GROUP = { key: "other-tasks", title: "Other tasks" };

// One group per source map, in file name order, then the tasks no source map
// names. A task that two source maps name shows in both groups.
export function buildProgress(files: ReadonlyMap<string, FileText>): TaskProgress {
  const names = [...files.keys()].toSorted();
  const tasks = new Map(
    names.filter(isTaskFile).map((name) => [name, parseTask(name, files.get(name)!)] as const),
  );
  const groups = names
    .filter(isSourceMapFile)
    .map((name) => sourceMapGroup(name, files.get(name)!, tasks));
  const named = new Set(groups.flatMap((group) => group.rows.map((row) => row.file)));
  const others = [...tasks.values()]
    .filter((task) => !named.has(task.file))
    .map((task) => rowOf(task, tasks));
  if (others.length > 0) groups.push(groupOf(OTHER_GROUP.key, OTHER_GROUP.title, others));
  return { groups };
}

// The existing tasks a source map names, once each, in file name order.
function sourceMapGroup(
  file: string,
  content: FileText,
  tasks: ReadonlyMap<string, Task>,
): TaskGroup {
  if (!content.isRead) return { ...groupOf(file, file, []), isUnreadable: true };
  const map = parseSourceMap(file, content.text);
  const rows = [...new Set(map.tasks)]
    .filter((name) => tasks.has(name))
    .toSorted()
    .map((name) => rowOf(tasks.get(name)!, tasks));
  return groupOf(file, map.title, rows);
}

function groupOf(key: string, title: string, rows: TaskRow[]): TaskGroup {
  const done = rows.filter((row) => row.marker === "done").length;
  const hasActivity = rows.some((row) => row.marker === "running" || row.marker === "failed");
  return { key, title, rows, done, hasActivity, isUnreadable: false };
}

function rowOf(task: Task, tasks: ReadonlyMap<string, Task>): TaskRow {
  return {
    file: task.file,
    title: task.title,
    marker: markerOf(task, tasks),
    failure: task.isValid ? task.failure : [],
  };
}

// A pending task is ready once every task it depends on exists and is done.
function markerOf(task: Task, tasks: ReadonlyMap<string, Task>): TaskMarker {
  if (!task.isValid) return "invalid";
  if (task.state !== "pending") return task.state;
  const isReady = task.dependsOn.every((file) => isDone(tasks.get(file)));
  return isReady ? "ready" : "waiting";
}

function isDone(task: Task | undefined): boolean {
  return task?.isValid === true && task.state === "done";
}
