import { atom, read, update } from "claude-code";
import type { EngineInterface, Register, ThemeKey } from "claude-code";

import type { TaskGroup, TaskMarker, TaskProgress } from "../types";
import { buildProgress, isSourceMapFile, isTaskFile } from "./progress";
import type { FileText } from "./progress";

const PANE = "task-progress";
const TITLE = "Task progress";
const FOLDER = "action-items/agent-tasks";
const MAX_STALENESS_MS = 10_000;
const SCAN_MS = 2000;
const REREAD_MS = MAX_STALENESS_MS - SCAN_MS;
const MAX_REUSES = REREAD_MS / SCAN_MS - 1;
// The most bytes the host answers in one read.
const MAX_READ = 4 * 1024 * 1024;
// The host has `Uint8Array.fromBase64`, which the generated TypeScript lib predates.
const Bytes = Uint8Array as unknown as { fromBase64(base64: string): Uint8Array };

const MARKS: Record<
  TaskMarker,
  {
    glyph: string;
    color: ThemeKey;
    isHeavy: boolean;
    title: "dim" | "bold" | "plain";
    wrap: "truncate-end" | "wrap";
  }
> = {
  done: { glyph: "✓", color: "success", isHeavy: true, title: "dim", wrap: "truncate-end" },
  running: { glyph: "●", color: "warning", isHeavy: true, title: "bold", wrap: "wrap" },
  failed: { glyph: "✗", color: "error", isHeavy: true, title: "plain", wrap: "wrap" },
  ready: { glyph: "○", color: "suggestion", isHeavy: false, title: "plain", wrap: "wrap" },
  waiting: { glyph: "·", color: "inactive", isHeavy: false, title: "dim", wrap: "truncate-end" },
  invalid: { glyph: "!", color: "error", isHeavy: true, title: "plain", wrap: "wrap" },
};

const INDENT = 2;
const MARK_COLUMN = 2;
const COUNT_GAP = 1;
const CARD_PADDING = 1;
const CARD_EDGE = 1 + CARD_PADDING;
const NO_BREAK_SPACE = "\u00a0";
const OPEN = {
  id: PANE,
  title: TITLE,
  columns: 48,
  backgroundColor: "transparent",
};

function cardColor(group: TaskGroup): ThemeKey {
  const markers = new Set(group.rows.map((row) => row.marker));
  if (group.isUnreadable || markers.has("failed") || markers.has("invalid")) return "error";
  if (markers.has("running")) return "warning";
  if (group.rows.length > 0 && group.done === group.rows.length) return "success";
  return "inactive";
}

function doneCount(group: TaskGroup): string {
  return `${group.done}/${group.rows.length}`;
}

function segmentWidths(count: number, columns: number): { widths: number[]; gap: number } {
  if (count === 0 || columns <= 0) return { widths: [], gap: 0 };
  if (count > columns) return { widths: Array<number>(columns).fill(1), gap: 0 };
  const gap = count * 2 - 1 <= columns ? 1 : 0;
  const room = columns - gap * (count - 1);
  const base = Math.floor(room / count);
  const extra = room - base * count;
  return { widths: Array.from({ length: count }, (_, at) => base + (at < extra ? 1 : 0)), gap };
}

const progress = atom(
  { plugin: "task-executor", key: "progress" } as const,
  { groups: [] } as TaskProgress,
  {
    shape: "progress-2",
  },
);
const openChoices = atom(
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
  const group = (await read($, progress)).groups.find((one) => one.key === key);
  if (group === undefined) return;
  await update($, openChoices, (chosen) => ({ ...chosen, [key]: !isOpen(group, chosen) }));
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

type Reading = { size: number; mtimeMs: number; content: FileText; reuses: number };

type Listing = { isKnown: true; readings: Map<string, Reading> } | { isKnown: false };

async function readFolder(
  $: EngineInterface,
  earlier: ReadonlyMap<string, Reading>,
): Promise<Listing> {
  const readings = new Map<string, Reading>();
  const folder = `${await $.session.root()}/${FOLDER}`;
  let entries;
  try {
    entries = await $.fs.list(folder);
  } catch {
    const isThere = await $.fs.exists(folder).catch(() => true);
    return isThere ? { isKnown: false } : { isKnown: true, readings };
  }
  const rereads: Promise<void>[] = [];
  for (const { name, kind, size, mtimeMs } of entries) {
    if (kind !== "file" || !(isTaskFile(name) || isSourceMapFile(name))) continue;
    const known = earlier.get(name);
    if (
      known?.content.isRead === true &&
      known.size === size &&
      known.mtimeMs === mtimeMs &&
      known.reuses < MAX_REUSES
    ) {
      readings.set(name, { ...known, reuses: known.reuses + 1 });
      continue;
    }
    rereads.push(
      readText($, `${folder}/${name}`)
        .then((text): FileText => ({ isRead: true, text }))
        .catch((): FileText => ({ isRead: false }))
        .then((content) => {
          readings.set(name, { size, mtimeMs, content, reuses: 0 });
        }),
    );
  }
  await Promise.all(rereads);
  return { isKnown: true, readings };
}

function isSameContent(
  earlier: ReadonlyMap<string, Reading>,
  latest: ReadonlyMap<string, Reading>,
): boolean {
  if (earlier.size !== latest.size) return false;
  const textOf = (content: FileText) => (content.isRead ? content.text : undefined);
  for (const [name, { content }] of latest) {
    const known = earlier.get(name);
    if (known === undefined || textOf(known.content) !== textOf(content)) return false;
  }
  return true;
}

type Scans = {
  storedReadings: Map<string, Reading>;
  latestTicket: number;
  writesInFlight: number;
  isStoredCurrent: boolean;
};

type ScanMode = "reuse-unchanged" | "reread-all";

function isLatest(scans: Scans, ticket: number): boolean {
  return ticket === scans.latestTicket;
}

async function store(
  $: EngineInterface,
  scans: Scans,
  ticket: number,
  next: TaskProgress,
): Promise<void> {
  const isWriteInFlight = scans.writesInFlight > 0;
  const isStored = JSON.stringify(await read($, progress)) === JSON.stringify(next);
  if (isStored && !isWriteInFlight) return;
  scans.writesInFlight += 1;
  try {
    await update($, progress, (stored) => (isLatest(scans, ticket) ? next : stored));
  } finally {
    scans.writesInFlight -= 1;
    if (!isLatest(scans, ticket)) scans.isStoredCurrent = false;
  }
}

async function publish(
  $: EngineInterface,
  scans: Scans,
  ticket: number,
  latest: ReadonlyMap<string, Reading>,
  mode: ScanMode,
): Promise<void> {
  const isChanged = !scans.isStoredCurrent || !isSameContent(scans.storedReadings, latest);
  if (mode === "reread-all" || isChanged) {
    const files = new Map([...latest].map(([name, { content }]) => [name, content]));
    await store($, scans, ticket, buildProgress(files));
  }
  if (!isLatest(scans, ticket)) return;
  scans.storedReadings = new Map(latest);
  scans.isStoredCurrent = true;
}

async function startScan(
  $: EngineInterface,
  scans: Scans,
  mode: ScanMode,
): Promise<{ ticket: number; listing: Listing }> {
  const ticket = ++scans.latestTicket;
  const earlier = mode === "reread-all" ? new Map() : scans.storedReadings;
  return { ticket, listing: await readFolder($, earlier) };
}

async function scan($: EngineInterface, scans: Scans, mode: ScanMode): Promise<void> {
  const { ticket, listing } = await startScan($, scans, mode);
  if (!listing.isKnown) return;
  await publish($, scans, ticket, listing.readings, mode);
}

export const register: Register = (on) => {
  const scans: Scans = {
    storedReadings: new Map(),
    latestTicket: 0,
    writesInFlight: 0,
    isStoredCurrent: false,
  };
  on("session.start", async ($, e, next) => {
    await $.command.register({
      name: "task-progress",
      description: "Show the agent tasks in action-items/agent-tasks/ and their states in a pane",
    });
    $.clock.every(SCAN_MS, () => scan($, scans, "reuse-unchanged"));
    const { ticket, listing } = await startScan($, scans, "reread-all");
    if (!listing.isKnown) return next(e);
    try {
      await publish($, scans, ticket, listing.readings, "reread-all");
    } finally {
      if ([...listing.readings.keys()].some(isTaskFile)) void $.ui.open(OPEN);
    }
    return next(e);
  });

  on("command.run", { command: "task-progress" }, async ($) => {
    await scan($, scans, "reread-all");
    await $.ui.open(OPEN);
    return { text: "Task progress pane opened." };
  });

  on("ui.render", { component: "Pane", requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e);
    const [{ groups }, chosen] = await Promise.all([read($, progress), read($, openChoices)]);
    if (groups.length === 0) {
      return <Text dimColor>No agent tasks in {FOLDER}/</Text>;
    }
    const countColumns = Math.max(
      0,
      ...groups.filter((group) => !group.isUnreadable).map((group) => doneCount(group).length),
    );
    const tapeColumns = e.props.bodyColumns - CARD_EDGE * 2 - INDENT - countColumns - COUNT_GAP;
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
                <Text bold>{group.title}</Text>
                {NO_BREAK_SPACE}
                <Text dimColor>{isShown ? "▾" : "▸"}</Text>
              </Button>
              <Box
                key={`tape:${group.key}`}
                flexDirection="row"
                paddingLeft={INDENT}
                columnGap={COUNT_GAP}
              >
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
              {isShown &&
                group.rows.flatMap((row) => {
                  const mark = MARKS[row.marker];
                  return [
                    <Box flexDirection="row" paddingLeft={INDENT}>
                      <Box width={MARK_COLUMN} flexShrink={0}>
                        <Text color={mark.color}>{mark.glyph}</Text>
                      </Box>
                      <Text
                        dimColor={mark.title === "dim"}
                        bold={mark.title === "bold"}
                        wrap={mark.wrap}
                      >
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
