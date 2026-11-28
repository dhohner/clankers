import { atom, read, update } from "claude-code";
import type { EngineInterface, Register, ThemeKey } from "claude-code";

import type { TaskGroup, TaskMarker, TaskProgress } from "../types";
import { buildProgress, isSourceMapFile, isTaskFile } from "./progress";

const PANE = "task-progress";
const TITLE = "Task progress";
// Relative to the session's project root, which a shell `cd` does not move.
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

// Each state's glyph, the color of its glyph and tape segment, whether the
// tape draws it heavy (settled or under way) or light (not started), and how
// its row's title is emphasized.
const MARKS: Record<
  TaskMarker,
  { glyph: string; color: ThemeKey; isHeavy: boolean; title: "dim" | "bold" | "plain" }
> = {
  done: { glyph: "✓", color: "success", isHeavy: true, title: "dim" },
  running: { glyph: "●", color: "warning", isHeavy: true, title: "bold" },
  failed: { glyph: "✗", color: "error", isHeavy: true, title: "plain" },
  ready: { glyph: "○", color: "suggestion", isHeavy: false, title: "plain" },
  waiting: { glyph: "·", color: "inactive", isHeavy: false, title: "dim" },
  invalid: { glyph: "!", color: "error", isHeavy: true, title: "plain" },
};

// Rows of a group, and its tape, start past the fold glyph.
const INDENT = 2;
// A row's glyph and the space after it, so failure items line up under its title.
const MARK_COLUMN = 2;
const CARD_PADDING = 1;
// A card's border and inner padding, on each side.
const CARD_EDGE = 1 + CARD_PADDING;
const OPEN = {
  id: PANE,
  title: TITLE,
  // Body columns asked of the dock, so a title fits on a line or two.
  columns: 48,
  // Painted under the pane's body: none, so the pane shares the transcript's
  // background and the cards carry the structure.
  backgroundColor: "transparent",
};

// A card's border shows what needs attention in its group: a failure first,
// then work under way, then a finished group.
function cardColor(group: TaskGroup): ThemeKey {
  const markers = new Set(group.rows.map((row) => row.marker));
  if (group.isUnreadable || markers.has("failed") || markers.has("invalid")) return "error";
  if (markers.has("running")) return "warning";
  if (group.rows.length > 0 && group.done === group.rows.length) return "success";
  return "inactive";
}

// The widths of a tape's segments, one per task, filling `columns` with one
// cell between segments, so every group's tape ends in the same column. With
// too little room for gaps, segments touch; with too little for one cell
// each, the tape holds the first `columns` tasks.
function segmentWidths(count: number, columns: number): { widths: number[]; gap: number } {
  if (count === 0 || columns <= 0) return { widths: [], gap: 0 };
  if (count > columns) return { widths: Array<number>(columns).fill(1), gap: 0 };
  const gap = count * 2 - 1 <= columns ? 1 : 0;
  const room = columns - gap * (count - 1);
  const base = Math.floor(room / count);
  const extra = room - base * count;
  return { widths: Array.from({ length: count }, (_, at) => base + (at < extra ? 1 : 0)), gap };
}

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
// to MAX_REUSES scans; a failed read is retried on each scan. Undefined when
// the listing fails while the folder exists or its existence cannot be
// checked, since such a failure says nothing of its files.
async function readFolder(
  $: EngineInterface,
  earlier: ReadonlyMap<string, Reading>,
): Promise<Map<string, Reading> | undefined> {
  const readings = new Map<string, Reading>();
  const folder = `${await $.session.root()}/${FOLDER}`;
  let entries;
  try {
    entries = await $.fs.list(folder);
  } catch {
    const isThere = await $.fs.exists(folder).catch(() => true);
    return isThere ? undefined : readings;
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

// A scan that `rereads` reads every file and rebuilds the progress. One whose
// listing tells nothing leaves the stored progress as it is.
async function scan($: EngineInterface, scans: Scans, rereads = false): Promise<void> {
  const ticket = ++scans.started;
  const latest = await readFolder($, rereads ? new Map() : scans.readings);
  if (latest === undefined) return;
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
    if (latest === undefined) return next(e);
    try {
      await publish($, scans, ticket, latest, true);
    } finally {
      if ([...latest.keys()].some(isTaskFile)) void $.ui.open(OPEN);
    }
    return next(e);
  });

  on("command.run", { command: "task-progress" }, async ($) => {
    // The person asked to look now, so nothing waits for a later scan.
    await scan($, scans, true);
    await $.ui.open(OPEN);
    return { text: "Task progress pane opened." };
  });

  on("ui.render", { component: "Pane", requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e);
    const [{ groups }, chosen] = await Promise.all([read($, progress), read($, toggles)]);
    if (groups.length === 0) {
      return <Text dimColor>No agent tasks in {FOLDER}/</Text>;
    }
    const tapeColumns = e.props.bodyColumns - CARD_EDGE * 2 - INDENT;
    return (
      <Box flexDirection="column" rowGap={1}>
        {groups.map((group) => {
          const isShown = isOpen(group, chosen);
          const { widths, gap } = segmentWidths(group.rows.length, tapeColumns);
          return (
            <Box
              flexDirection="column"
              borderStyle="round"
              borderColor={cardColor(group)}
              paddingX={CARD_PADDING}
            >
              <Button key={`group:${group.key}`} plain onPress={() => toggle($, group.key)}>
                <Text dimColor>{isShown ? "▾" : "▸"}</Text> <Text bold>{group.title}</Text>{" "}
                {group.isUnreadable ? (
                  <Text color="error">unreadable</Text>
                ) : (
                  <Text dimColor>{`${group.done}/${group.rows.length}`}</Text>
                )}
              </Button>
              {/* One segment per task in row order, so a closed group still shows where it stands. */}
              <Box key={`tape:${group.key}`} flexDirection="row" paddingLeft={INDENT} columnGap={gap}>
                {widths.map((width, at) => {
                  const mark = MARKS[group.rows[at]!.marker];
                  return (
                    <Text color={mark.color} dimColor={!mark.isHeavy}>
                      {(mark.isHeavy ? "━" : "─").repeat(width)}
                    </Text>
                  );
                })}
              </Box>
              {isShown &&
                group.rows.flatMap((row) => {
                  const mark = MARKS[row.marker];
                  return [
                    // A box per column, not leading spaces, so a wrapped title keeps its indent.
                    <Box flexDirection="row" paddingLeft={INDENT}>
                      <Box width={MARK_COLUMN} flexShrink={0}>
                        <Text color={mark.color}>{mark.glyph}</Text>
                      </Box>
                      <Text dimColor={mark.title === "dim"} bold={mark.title === "bold"}>
                        {row.title}
                      </Text>
                    </Box>,
                    ...row.failure.map((item) => (
                      <Box flexDirection="row" paddingLeft={INDENT + MARK_COLUMN}>
                        <Box width={MARK_COLUMN} flexShrink={0}>
                          <Text color="error">╰</Text>
                        </Box>
                        <Text color="error">{item}</Text>
                      </Box>
                    )),
                  ];
                })}
            </Box>
          );
        })}
      </Box>
    );
  });
};
