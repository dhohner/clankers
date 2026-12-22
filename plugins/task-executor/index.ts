import { join } from "node:path";

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

import { TASK_FOLDER, isTaskFile } from "./hooks/progress/task-folder";
import type { FileText } from "./hooks/progress/task-folder";
import { endSessionChoices, sessionChoices } from "./pi/group-choices";
import { TaskPanel } from "./pi/panel";
import type { PanelTui } from "./pi/panel";
import { listTaskFolder, readTaskFolder } from "./pi/read-task-folder";

const COLUMNS = 48;

export default function taskProgress(pi: ExtensionAPI): void {
  installTaskProgress(pi);
}

export function installTaskProgress(pi: ExtensionAPI, read = readTaskFolder): void {
  let panel: TaskPanel | undefined;
  // The session start that may still open the panel, which `/task-progress` and shutdown cancel.
  let pendingStart: object | undefined;

  // Files that session start has read become the panel's first contents instead of a second read.
  function open(
    ctx: ExtensionContext,
    isRequested: boolean,
    files?: ReadonlyMap<string, FileText>,
  ): void {
    const folder = join(ctx.cwd, TASK_FOLDER);
    // The overlay's callbacks belong to this panel, while `panel` clears when it closes.
    let opened: TaskPanel | undefined;
    // The promise settles only when the panel closes.
    void ctx.ui.custom<void>(
      (tui, theme, _keybindings, done) => {
        opened = new TaskPanel(
          // SAFETY: Pi passes one of its renderers, and both renderers have getFocusedComponent.
          tui as PanelTui,
          theme,
          () => read(folder),
          () => {
            panel = undefined;
            done();
          },
          isRequested,
          sessionChoices(ctx.sessionManager.getSessionId()),
        );
        panel = opened;

        if (files === undefined) void opened.scan();
        else opened.seed(files);

        return opened;
      },
      {
        overlay: true,
        // A capturing overlay would take the keyboard back whenever another overlay closes.
        overlayOptions: {
          anchor: "top-right",
          width: COLUMNS,
          nonCapturing: true,
          visible: (columns) => opened?.isVisibleAt(columns) === true,
        },
        onHandle: (handle) => opened?.show(handle),
      },
    );
  }

  pi.on("session_start", async (_event, ctx) => {
    if (ctx.mode !== "tui") return;
    const start = {};
    pendingStart = start;
    const folder = join(ctx.cwd, TASK_FOLDER);
    // Only a task file opens the panel, so its name settles that before any file is read.
    const names = await listTaskFolder(folder);

    if (names === undefined || !names.some(isTaskFile)) return;
    const files = await read(folder, names);

    if (pendingStart === start) open(ctx, false, files);
  });

  pi.on("session_shutdown", (event, ctx) => {
    pendingStart = undefined;
    panel?.dispose();

    // `/reload` ends no session, so the group choices stay for the extension that Pi loads next.
    if (event.reason !== "reload") endSessionChoices(ctx.sessionManager.getSessionId());
  });

  pi.registerCommand("task-progress", {
    description: `Show the agent tasks in ${TASK_FOLDER}/ and their states in a panel`,
    handler: async (_args, ctx) => {
      if (ctx.mode !== "tui") return;
      pendingStart = undefined;

      if (panel === undefined) {
        open(ctx, true);

        return;
      }

      panel.request();
    },
  });
}
