import { atom, read, update } from "claude-code";
import type { EngineInterface, Register, ThemeKey } from "claude-code";

import type { TaskGroup, TaskMarker, TaskProgress } from "../types";
import { buildProgress, isSourceMapFile, isTaskFile } from "./progress";

const PANE = "task-progress";
const TITLE = "Task progress";
// Relative to the session's working directory.
const FOLDER = "action-items/agent-tasks";
// Well inside the 10 seconds a change may take to show.
const SCAN_MS = 2000;
// A write can keep a file's size and modification time. Reusing its text for
// at most this many scans rereads it within (1 + MAX_REUSES) * SCAN_MS, 8 of
// the 10 seconds a change may take to show.
const MAX_REUSES = 3;
// The most bytes the host answers in one read.
const MAX_READ = 4 * 1024 * 1024;
// The host has `Uint8Array.fromBase64`, which the generated TypeScript lib predates.
const Bytes = Uint8Array as unknown as { fromBase64(base64: string): Uint8Array };

const MARKS: Record<TaskMarker, { glyph: string; color: ThemeKey }> = {
  done: { glyph: "✓", color: "success" },
  running: { glyph: "●", color: "warning" },
  failed: { glyph: "✗", color: "error" },
  ready: { glyph: "○", color: "suggestion" },
  waiting: { glyph: "·", color: "inactive" },
  invalid: { glyph: "!", color: "error" },
};

// Change a tag when its value's fields change: it declines what an earlier
// version stored, which outlives a reload.
const progress = atom(
  { plugin: "task-executor", key: "progress" } as const,
  { groups: [] } as TaskProgress,
  {
    shape: "progress-2",
  },
);
// The groups the person opened or closed, by group key, for this session:
// a group not listed follows the open rule.
const toggles = atom(
  { plugin: "task-executor", key: "toggles" } as const,
  {} as Record<string, boolean>,
  {
    shape: "toggles-1",
  },
);

function isOpen(group: TaskGroup, chosen: Record<string, boolean>): boolean {
  return chosen[group.key] ?? group.hasActivity;
}

async function toggle($: EngineInterface, key: string): Promise<void> {
  // Judged from the values now, never from those the drawing captured.
  const group = (await read($, progress)).groups.find((one) => one.key === key);
  if (group === undefined) return;
  await update($, toggles, (chosen) => ({ ...chosen, [key]: !isOpen(group, chosen) }));
}

// A file's text, read as successive byte ranges and decoded once, so that no
// range edge cuts a character. The host's TextDecoder ignores `stream`, so
// decoding each range in turn would.
async function readText($: EngineInterface, path: string): Promise<string> {
  const chunks: Uint8Array[] = [];
  for (let offset = 0; ; offset += MAX_READ) {
    const { base64 } = await $.fs.read(path, { as: "bytes", offset, length: MAX_READ });
    const chunk = Bytes.fromBase64(base64);
    chunks.push(chunk);
    if (chunk.length < MAX_READ) break;
  }
  if (chunks.length === 1) return new TextDecoder().decode(chunks[0]);
  const bytes = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.length;
  }
  return new TextDecoder().decode(bytes);
}

// A file's text as read, with the listing's size and modification time then,
// and the scans since that reused it; undefined text is a failed read.
type Reading = { size: number; mtimeMs: number; text: string | undefined; reuses: number };

// Each listed task file or source map and its reading. A file whose size and
// modification time match its earlier reading keeps that text unread for up
// to MAX_REUSES scans; a failed read is retried on each scan.
async function readFolder(
  $: EngineInterface,
  earlier: ReadonlyMap<string, Reading>,
): Promise<Map<string, Reading>> {
  const readings = new Map<string, Reading>();
  const folder = `${await $.session.cwd()}/${FOLDER}`;
  let entries;
  try {
    entries = await $.fs.list(folder);
  } catch {
    return readings;
  }
  const rereads: Promise<void>[] = [];
  for (const { name, kind, size, mtimeMs } of entries) {
    if (kind !== "file" || !(isTaskFile(name) || isSourceMapFile(name))) continue;
    const known = earlier.get(name);
    if (
      known?.text !== undefined &&
      known.size === size &&
      known.mtimeMs === mtimeMs &&
      known.reuses < MAX_REUSES
    ) {
      readings.set(name, { ...known, reuses: known.reuses + 1 });
      continue;
    }
    // A file removed between the listing and the read shows as unreadable
    // until the next scan settles it.
    rereads.push(
      readText($, `${folder}/${name}`)
        .catch(() => undefined)
        .then((text) => {
          readings.set(name, { size, mtimeMs, text, reuses: 0 });
        }),
    );
  }
  await Promise.all(rereads);
  return readings;
}

// Whether two scans hold the same files with the same text.
function isSameContent(
  earlier: ReadonlyMap<string, Reading>,
  latest: ReadonlyMap<string, Reading>,
): boolean {
  if (earlier.size !== latest.size) return false;
  for (const [name, { text }] of latest) {
    if (!earlier.has(name) || earlier.get(name)!.text !== text) return false;
  }
  return true;
}

// The latest stored scan's readings, by file name, the number of scans
// started, the progress writes in flight, and whether the stored progress is
// known to show `readings`: startup, timed, and /task-progress scans can
// overlap, and a write that a later scan overtook can still land.
type Scans = {
  readings: Map<string, Reading>;
  started: number;
  writing: number;
  isShown: boolean;
};

// Stores the progress `latest` shows, then replaces the readings with it, which
// the next scan reuses: after a failed write, the next scan finds its content
// changed and writes again. Scan `ticket` writes neither once a later scan has
// started, which reads the files afresh; the check runs inside `update`, whose
// version check retries a write that another one overtook, so the latest
// scan's progress is the one left stored. With `rebuilds`, it rebuilds the
// progress, which a stored value from an earlier load may no longer match;
// otherwise only when the content changed.
async function publish(
  $: EngineInterface,
  scans: Scans,
  ticket: number,
  latest: ReadonlyMap<string, Reading>,
  rebuilds: boolean,
): Promise<void> {
  if (rebuilds || !scans.isShown || !isSameContent(scans.readings, latest)) {
    const next = buildProgress(new Map([...latest].map(([name, { text }]) => [name, text])));
    // An unchanged scan writes nothing, so the pane redraws only on a change.
    // A write in flight as the read begins may land before its answer
    // arrives. One that starts later is an overtaken scan's, which writes the
    // stored value back, or a later scan's, which this one then defers to.
    const isOverlapped = scans.writing > 0;
    const isStored = JSON.stringify(await read($, progress)) === JSON.stringify(next);
    if (!isStored || isOverlapped) {
      scans.writing += 1;
      try {
        await update($, progress, (stored) => (ticket === scans.started ? next : stored));
      } finally {
        scans.writing -= 1;
        // An overtaken write may have landed after the later scan's, so the
        // next scan rebuilds even for unchanged files.
        if (ticket !== scans.started) scans.isShown = false;
      }
    }
  }
  if (ticket !== scans.started) return;
  scans.readings = new Map(latest);
  scans.isShown = true;
}

// A scan that `rereads` reads every file and rebuilds the progress.
async function scan($: EngineInterface, scans: Scans, rereads = false): Promise<void> {
  const ticket = ++scans.started;
  const latest = await readFolder($, rereads ? new Map() : scans.readings);
  await publish($, scans, ticket, latest, rereads);
}

export const register: Register = (on) => {
  const scans: Scans = {
    readings: new Map(),
    started: 0,
    writing: 0,
    isShown: false,
  };
  on("session.start", async ($, e, next) => {
    await $.command.register({
      name: "task-progress",
      description: "Show the agent tasks in action-items/agent-tasks/ and their states in a pane",
    });
    // The timer and the open request wait on no write, so a failed first
    // write leaves the next scan to store the progress.
    $.clock.every(SCAN_MS, () => scan($, scans));
    const ticket = ++scans.started;
    const latest = await readFolder($, new Map());
    try {
      await publish($, scans, ticket, latest, true);
    } finally {
      if ([...latest.keys()].some(isTaskFile)) void $.ui.open({ id: PANE, title: TITLE });
    }
    return next(e);
  });

  on("command.run", { command: "task-progress" }, async ($) => {
    // The person asked to look now, so nothing waits for a later scan.
    await scan($, scans, true);
    await $.ui.open({ id: PANE, title: TITLE });
    return { text: "Task progress pane opened." };
  });

  on("ui.render", { component: "Pane", requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e);
    const [{ groups }, chosen] = await Promise.all([read($, progress), read($, toggles)]);
    if (groups.length === 0) {
      return <Text dimColor>No agent tasks in {FOLDER}/</Text>;
    }
    return (
      <Box flexDirection="column">
        {groups.map((group) => {
          const isShown = isOpen(group, chosen);
          return (
            <Box flexDirection="column">
              <Button key={`group:${group.key}`} plain onPress={() => toggle($, group.key)}>
                {isShown ? "▾" : "▸"} {group.title}{" "}
                {group.isUnreadable ? (
                  <Text color="error">unreadable</Text>
                ) : (
                  <Text dimColor>{`${group.done}/${group.rows.length}`}</Text>
                )}
              </Button>
              {isShown &&
                // Padding, not leading spaces, so a wrapped line keeps its indent.
                group.rows.flatMap((row) => [
                  <Box paddingLeft={2}>
                    <Text color={MARKS[row.marker].color}>
                      {MARKS[row.marker].glyph} {row.marker.padEnd(7)}{" "}
                    </Text>
                    <Text>{row.title}</Text>
                  </Box>,
                  ...row.failure.map((item) => (
                    <Box paddingLeft={6}>
                      <Text color="error">– {item}</Text>
                    </Box>
                  )),
                ])}
            </Box>
          );
        })}
      </Box>
    );
  });
};
