// The task progress pane's hooks module. It connects the engine's events to
// the scanner, the stored state and the pane; README.md beside it maps the folders.

import type { Register } from "claude-code";

import { TaskPane } from "./pane/task-pane";
import { isTaskFile } from "./progress/task-folder";
import { createScanner, publishScan, readScan, scan } from "./scanner/scanner";
import { SCAN_MS } from "./scanner/timing";
import { readOpenChoices, readProgress, toggle } from "./state";

// `claude plugin validate` reads hook matchers and the command's name from this
// file's source alone: the pane id from a const here, and the command's name
// only as a string literal at each use.
const PANE = "task-progress";
const OPEN = { id: PANE, title: "Task progress", columns: 48, backgroundColor: "transparent" };

export const register: Register = (on) => {
  const scanner = createScanner();

  on("session.start", async ($, e, next) => {
    await $.command.register({
      name: "task-progress",
      description: "Show the agent tasks in action-items/agent-tasks/ and their states in a pane",
    });
    $.clock.every(SCAN_MS, () => scan($, scanner, "reuse-unchanged"));
    // Replaces progress an earlier load stored, which may describe other files.
    const folder = await readScan($, scanner, "reread-all");
    if (!folder.isKnown) return next(e);
    try {
      await publishScan($, scanner, folder);
    } finally {
      // Opens the pane even when the write was refused; a timed scan stores it later.
      if ([...folder.readings.keys()].some(isTaskFile)) void $.ui.open(OPEN);
    }
    return next(e);
  });

  on("command.run", { command: "task-progress" }, async ($) => {
    await scan($, scanner, "reread-all");
    await $.ui.open(OPEN);
    return { text: "Task progress pane opened." };
  });

  on("ui.render", { component: "Pane", requestId: PANE }, async ($, e) => {
    const [{ groups }, chosen] = await Promise.all([readProgress($), readOpenChoices($)]);
    return (
      <TaskPane
        ui={$.ui.resolve(e)}
        groups={groups}
        openChoices={chosen}
        bodyColumns={e.props.bodyColumns}
        onToggle={(key) => toggle($, key)}
      />
    );
  });
};
