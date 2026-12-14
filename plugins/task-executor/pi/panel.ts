import type { Theme } from "@earendil-works/pi-coding-agent";
import { Key, matchesKey, visibleWidth } from "@earendil-works/pi-tui";
import type {
  Component,
  Focusable,
  OverlayHandle,
  TUI,
  TuiAltScreen,
  TuiMouseEvent,
  TuiMouseEventResult,
} from "@earendil-works/pi-tui";

import { buildProgress } from "../hooks/progress/build-progress";
import { NO_TASKS_MESSAGE, isSameFiles } from "../hooks/progress/task-folder";
import type { FileText } from "../hooks/progress/task-folder";
import { SCAN_MS } from "../hooks/scanner/timing";
import type { TaskGroup } from "../types";
import { cardDrawer, drawTitle } from "./draw-groups";
import type { DrawnGroup } from "./draw-groups";
import type { GroupChoices } from "./group-choices";
import type { readTaskFolder } from "./read-task-folder";
import { cardLayout, titleAt } from "./title-at";
import type { CardLayout } from "./title-at";

const TITLE = "Task progress";

// The key hints from longest to shortest. The header shows the first that fits beside the title.
const KEYS = ["↑↓ enter · esc editor · q close", "↑↓ enter · esc · q"];

// A panel that opened by itself shows only from this width, so that it leaves room for the chat.
const MIN_COLUMNS = 120;

// Members that Pi's TUI type leaves out. Both renderers have the focus method, and only fullscreen
// has the selection ones. `getSelectionBounds` is private there, so Pick cannot name it.
export type PanelTui = TUI &
  Pick<TuiAltScreen, "getFocusedComponent"> &
  Partial<Pick<TuiAltScreen, "hasActiveSelection" | "resetTextSelection">> & {
    getSelectionBounds?: () => object | undefined;
  };

// The drawn cards, which Pi asks for on every frame, the first list line of each, and how to draw
// one of them again.
type Cards = CardLayout & {
  width: number;
  lines: string[];
  draw: ReturnType<typeof cardDrawer>;
};

// The selected group and how far the first shown line is below its top border, which is negative
// while the group starts lower in the panel.
type Anchor = { key: string; offset: number };

export class TaskPanel implements Component, Focusable {
  #handle: OverlayHandle | undefined;
  // What had the keyboard before the panel took it: the editor.
  #editor: Component | null = null;
  // Whether the panel takes the keyboard back from the editor once the text selection that hides it
  // clears. Ends when the keyboard moves elsewhere.
  #isReturning = false;
  // Set while the panel asks Pi whether it is still the overlay that Pi would return the keyboard to.
  #probe: { isAnswered: boolean } | undefined;
  #takingKeyboard = false;
  #files: ReadonlyMap<string, FileText> | undefined;
  #groups: TaskGroup[] | undefined;
  #cards: Cards | undefined;
  // The key of the selected group, which the arrow keys move.
  #selected: string | undefined;
  // The first list line that the panel shows, and the width and list lines of the last frame. Keys
  // can come before the next frame, so they redraw the cards at that width.
  #top = 0;
  #width: number | undefined;
  #listRows = 0;
  // The cards and first list line of the last frame. A click resolves against what the user saw,
  // which a key or scan may have changed since. A redraw makes new cards and leaves these as they are.
  #painted: { cards: Cards; top: number } | undefined;
  #latestTicket = 0;
  readonly #timer = setInterval(() => void this.scan(), SCAN_MS);

  constructor(
    private readonly tui: PanelTui,
    private readonly theme: Theme,
    private readonly read: () => ReturnType<typeof readTaskFolder>,
    private readonly close: () => void,
    // Whether the user asked for the panel, rather than session start opening it.
    private isRequested: boolean,
    private readonly choices: GroupChoices,
  ) {}

  // Pi hands over the handle once it shows the panel.
  show(handle: OverlayHandle): void {
    this.#handle = handle;

    if (this.isRequested) this.#takeKeyboard();
  }

  // Pi asks on every render whether the panel shows, which a narrow terminal or a text selection
  // can prevent.
  isVisibleAt(columns: number): boolean {
    if (!this.isRequested && columns < MIN_COLUMNS) return false;

    // Pi's public check misses a selection of blank cells, so it is only the fallback for a Pi version
    // without the private one.
    const selected = this.tui.getSelectionBounds
      ? this.tui.getSelectionBounds() !== undefined
      : this.tui.hasActiveSelection?.() === true;

    if (this.#probe) {
      this.#probe.isAnswered = true;

      return false;
    }

    if (this.#isReturning && this.#hasKeyboardElsewhere()) {
      this.#cancelReturn();

      // Pi may be about to act on the return that was just cancelled, unless the panel is hidden. The
      // cancellation requests a frame, which shows the panel.
      return false;
    }

    // Both focus changes ask about visibility again, so record the transition first.
    if (selected && this.focused && !this.#isReturning) {
      this.#isReturning = true;
      // Unlike the handle's unfocus(), this leaves the panel as Pi's pending return. While it is, Pi
      // asks about visibility at the start of each focus change, which shows where the keyboard was.
      this.tui.setFocus(this.#editor);
    } else if (!selected && this.#isReturning) {
      const isPending = this.#isPendingReturn();
      this.#isReturning = false;

      if (isPending) this.#focusPanel();
    }

    return !selected;
  }

  #hasKeyboardElsewhere(): boolean {
    return !this.focused && this.tui.getFocusedComponent() !== this.#editor;
  }

  // A dialog that took the keyboard replaced the panel as Pi's pending return, also if it has closed.
  // Focusing the editor again changes nothing, but Pi asks about the visibility of a pending overlay.
  #isPendingReturn(): boolean {
    const probe = { isAnswered: false };
    this.#probe = probe;

    try {
      this.tui.setFocus(this.#editor);
    } finally {
      this.#probe = undefined;
    }

    return probe.isAnswered;
  }

  #cancelReturn(): void {
    this.#isReturning = false;
    this.#handle?.unfocus();
    this.tui.requestRender();
  }

  // Asking for the panel shows it at any width from then on.
  request(): void {
    this.isRequested = true;
    this.#takeKeyboard();
    void this.scan();
  }

  // An extension can replace the editor while the panel is open, and the handle only remembers the
  // editor from when the panel opened.
  #takeKeyboard(): void {
    // Explicit focus supersedes the pending return that clearing the selection would trigger.
    this.#isReturning = false;
    this.tui.resetTextSelection?.();

    if (this.#handle === undefined || this.#handle.isFocused()) return;
    this.#editor = this.tui.getFocusedComponent();
    this.#focusPanel();
  }

  #focusPanel(): void {
    this.#takingKeyboard = true;

    try {
      this.#handle?.focus();
    } finally {
      this.#takingKeyboard = false;
    }
  }

  get focused(): boolean {
    return this.#handle?.isFocused() === true;
  }

  // Pi sets this when the keyboard moves. After another component takes the keyboard, Pi would give
  // it back to the panel later, so the panel lets go of it once Pi has finished the move.
  set focused(isFocused: boolean) {
    if (isFocused) {
      // A dialog opened over the focused panel remembers it as its return target.
      if (!this.#takingKeyboard) {
        this.#handle?.unfocus({ target: this.#editor });
        // During a selection, the visibility check in that call takes this for a focused panel.
        this.#cancelReturn();
      }

      return;
    }

    queueMicrotask(() => {
      if (!this.focused && !this.#isReturning) this.#handle?.unfocus();
    });
  }

  // Scans can overlap, and only the newest started one decides what the panel shows.
  async scan(): Promise<void> {
    const ticket = ++this.#latestTicket;
    const files = await this.read();

    if (ticket !== this.#latestTicket || files === undefined) return;
    this.seed(files);
  }

  // Shows files that were read before the panel opened, as if a scan had read them.
  seed(files: ReadonlyMap<string, FileText>): void {
    // The timer rescans an idle folder, and a render would repaint the terminal for nothing.
    if (this.#files !== undefined && isSameFiles(this.#files, files, (content) => content)) return;

    const anchor = this.#selectedAnchor();
    this.#files = files;
    this.#groups = buildProgress(files).groups;

    // The selection holds a key, so that a later scan that adds a group above keeps it. When the
    // selected group is gone, the panel selects the first one.
    if (this.#selectedIndex() === undefined) this.#selected = this.#groups[0]?.key;

    this.#cards = undefined;
    this.#restore(anchor);
    this.tui.requestRender();
  }

  // Pi cuts an overlay at the bottom, so the panel draws only the list lines that fit below its title.
  render(width: number): string[] {
    const rows = this.#freeRows();
    const listRows = Math.max(0, rows - 1);

    // A new width wraps the cards anew, and fewer rows end the list sooner, which can each move the
    // selected group out of the panel.
    const isResized =
      this.#width !== undefined && (width !== this.#width || listRows !== this.#listRows);

    const anchor = isResized ? this.#selectedAnchor() : undefined;
    this.#width = width;
    this.#listRows = listRows;
    this.#restore(anchor);

    // Before the first scan the list is empty, and a scan that finds no groups shows a message.
    const cards = this.#groups?.length ? this.#draw(width) : undefined;

    const lines =
      cards?.lines ?? (this.#groups === undefined ? [] : [this.theme.fg("dim", NO_TASKS_MESSAGE)]);

    this.#top = Math.max(0, Math.min(this.#top, lines.length - this.#listRows));
    this.#painted = cards === undefined ? undefined : { cards, top: this.#top };

    const shown = lines.slice(this.#top, this.#top + this.#listRows);
    this.#markSelected(shown, width);

    return [this.#header(width), ...shown].slice(0, rows);
  }

  // While the panel has the keyboard, it marks the title of the selected group in the shown lines.
  // The cards leave the mark out, so that a new selection draws no card again.
  #markSelected(shown: string[], width: number): void {
    if (!this.focused) return;
    const at = this.#selectedIndex();

    if (at === undefined) return;
    const group = this.#groups![at]!;
    const span = this.#span(at);

    if (span === undefined) return;
    const { color } = this.#lastCards()!.drawn[at]!;
    const title = drawTitle(group, this.theme, width, this.#isOpen(group), true, color);

    for (const [row, line] of title.entries()) {
      const index = span.start + 1 + row - this.#top;

      if (index >= 0 && index < shown.length) shown[index] = line;
    }
  }

  handleInput(data: string): void {
    if (matchesKey(data, Key.down)) return this.#move(1);

    if (matchesKey(data, Key.up)) return this.#move(-1);

    if (matchesKey(data, Key.enter)) {
      const at = this.#selectedIndex();

      if (at !== undefined) this.#toggle(at);

      return;
    }

    const isClosing = matchesKey(data, "q");

    if (!isClosing && !matchesKey(data, Key.escape)) return;
    this.#handle?.unfocus({ target: this.#editor });

    if (isClosing) this.close();
  }

  // Fullscreen mode sends mouse events to the panel, also while the editor has the keyboard.
  handleMouse(event: TuiMouseEvent): TuiMouseEventResult | undefined {
    if (event.type !== "click" || event.button !== "left" || this.#painted === undefined) {
      return undefined;
    }

    const key = titleAt(this.#painted.cards, this.#painted.top, event.y);

    if (key === undefined) return undefined;
    const at = this.#indexOf(key);

    // A group that is gone since the frame showed it changes neither the selection nor any group.
    if (at === undefined) return { handled: true };
    this.#selected = key;
    this.#toggle(at);

    return { handled: true };
  }

  invalidate(): void {
    this.#cards = undefined;
  }

  dispose(): void {
    clearInterval(this.#timer);
  }

  #header(width: number): string {
    const room = width - TITLE.length;
    const keys = this.focused ? (KEYS.find((hint) => visibleWidth(hint) < room) ?? "") : "";

    return this.theme.bold(TITLE) + this.theme.fg("dim", keys.padStart(room));
  }

  #draw(width: number): Cards {
    if (this.#cards?.width === width) return this.#cards;

    const groups = this.#groups ?? [];
    const draw = cardDrawer(groups, this.theme, width);
    this.#cards = stackCards(
      groups.map((group) => draw(group, this.#isOpen(group))),
      width,
      draw,
    );

    return this.#cards;
  }

  // The cards at the width of the last frame, before the panel's first frame none.
  #lastCards(): Cards | undefined {
    if (this.#width === undefined || this.#groups === undefined) return undefined;

    return this.#draw(this.#width);
  }

  // A group without a choice is open while it holds a running or failed task, as in the Claude Code
  // pane.
  #isOpen(group: TaskGroup): boolean {
    return this.choices.get(group.key) ?? group.hasActivity;
  }

  // The index of the group with this key, if the list holds it.
  #indexOf(key: string | undefined): number | undefined {
    const at = this.#groups?.findIndex((group) => group.key === key) ?? -1;

    return at === -1 ? undefined : at;
  }

  // The selected group, which is there whenever the list holds a group.
  #selectedIndex(): number | undefined {
    return this.#indexOf(this.#selected);
  }

  #selectedAnchor(): Anchor | undefined {
    const at = this.#selectedIndex();
    const span = at === undefined ? undefined : this.#span(at);

    if (this.#selected === undefined || span === undefined) return undefined;

    return { key: this.#selected, offset: this.#top - span.start };
  }

  // A scan can open or close groups above the selected one, and a new size can wrap or cut them, so
  // the panel keeps the selected group where the reader saw it. When the group is gone, the panel
  // shows the group it selects instead.
  #restore(anchor: Anchor | undefined): void {
    if (anchor === undefined) return;
    const at = this.#selectedIndex();
    const span = at === undefined ? undefined : this.#span(at);

    if (span === undefined) return;

    if (this.#selected !== anchor.key) return this.#reveal(span, 1);
    this.#top = span.start + anchor.offset;

    // A group that got shorter can end at or above the old offset, and fewer rows can end the list
    // above the group. A card that fits shows whole, a taller one that the list misses shows from
    // its start, and otherwise the reader keeps their place up to the card's last full panel.
    if (span.end - span.start <= this.#listRows) this.#reveal(span, 1);
    else if (this.#top + this.#listRows <= span.start) this.#top = span.start;
    else this.#top = Math.min(this.#top, span.end - this.#listRows);
  }

  // The lines of a group, from its top border to its bottom border, and the line after its title.
  #span(at: number): { start: number; end: number; titleEnd: number } | undefined {
    const cards = this.#lastCards();
    const start = cards?.starts[at];

    if (cards === undefined || start === undefined) return undefined;
    const { lines, titleRows } = cards.drawn[at]!;

    return { start, end: start + lines.length, titleEnd: start + 1 + titleRows };
  }

  // An arrow key first scrolls to the rest of the selected group, then selects the next group.
  #move(step: 1 | -1): void {
    const at = this.#selectedIndex();

    if (at === undefined) return;
    const span = this.#span(at);

    if (span === undefined) return;
    const rows = this.#listRows;
    const scroll = Math.max(1, Math.floor(rows / 2));
    const bottom = this.#top + rows;

    if (step === 1 && span.end > bottom) {
      this.#top = Math.min(this.#top + scroll, span.end - rows);
    } else if (step === -1 && span.start < this.#top) {
      this.#top = Math.max(this.#top - scroll, span.start);
    } else {
      const next = at + step;
      const target = this.#span(next);

      if (target === undefined) return;
      this.#selected = this.#groups?.[next]?.key;
      this.#reveal(target, step);
    }

    this.tui.requestRender();
  }

  // Scrolls a group into view. A group taller than the panel shows the end that the arrow key
  // reached first, so that the next presses scroll through it.
  #reveal({ start, end }: { start: number; end: number }, from: 1 | -1): void {
    const rows = this.#listRows;

    if (end - start > rows) {
      this.#top = from === 1 ? start : end - rows;
    } else if (start < this.#top) {
      this.#top = start;
    } else if (end > this.#top + rows) {
      this.#top = end - rows;
    }
  }

  #toggle(at: number): void {
    const group = this.#groups?.[at];

    if (group === undefined) return;
    const isOpening = !this.#isOpen(group);
    this.choices.set(group.key, isOpening);

    // Only the toggled card changes, so the others keep their lines. The panel keeps the cards of the
    // last frame, which a click resolves against, as they are.
    if (this.#cards !== undefined) {
      const { drawn, width, draw } = this.#cards;
      this.#cards = stackCards(drawn.with(at, draw(group, isOpening)), width, draw);
    }

    const span = this.#span(at);

    // An opened group shows as much of its card as fits, from its top. A closed group is shorter, and
    // a scan can move a clicked title below the list after the frame showed it, so the title stays in
    // view.
    if (span !== undefined && isOpening) this.#reveal(span, 1);
    else if (span !== undefined) {
      if (span.start < this.#top) this.#top = span.start;
      else if (span.titleEnd > this.#top + this.#listRows) {
        this.#top = span.titleEnd - this.#listRows;
      }
    }

    this.tui.requestRender();
  }

  // Fullscreen mode docks every child after the first, the chat, at the bottom of the terminal.
  #freeRows(): number {
    const { children, mode, terminal } = this.tui;

    if (mode !== "fullscreen") return terminal.rows;
    const docked = children.slice(1).map((child) => child.render(terminal.columns).length);

    return Math.max(0, terminal.rows - docked.reduce((sum, rows) => sum + rows, 0));
  }
}

function stackCards(drawn: DrawnGroup[], width: number, draw: Cards["draw"]): Cards {
  return { width, draw, ...cardLayout(drawn), lines: drawn.flatMap(({ lines }) => lines) };
}
