import type { Theme } from "@earendil-works/pi-coding-agent";
import { matchesKey } from "@earendil-works/pi-tui";
import type {
  Component,
  Focusable,
  OverlayHandle,
  TUI,
  TuiAltScreen,
} from "@earendil-works/pi-tui";

import { buildProgress } from "../hooks/progress/build-progress";
import { NO_TASKS_MESSAGE, isSameFiles } from "../hooks/progress/task-folder";
import type { FileText } from "../hooks/progress/task-folder";
import { SCAN_MS } from "../hooks/scanner/timing";
import type { TaskGroup } from "../types";
import { drawGroups } from "./draw-groups";
import type { readTaskFolder } from "./read-task-folder";

const TITLE = "Task progress";

const KEYS = "esc editor · q close";

// A panel that opened by itself shows only from this width, so that it leaves room for the chat.
const MIN_COLUMNS = 120;

// Both of Pi's renderers have this method, which its TUI type leaves out.
export type FocusTui = TUI & Pick<TuiAltScreen, "getFocusedComponent">;

export class TaskPanel implements Component, Focusable {
  #handle: OverlayHandle | undefined;
  // What had the keyboard before the panel took it: the editor.
  #editor: Component | null = null;
  #files: ReadonlyMap<string, FileText> | undefined;
  #groups: TaskGroup[] | undefined;
  // The drawn cards, which Pi asks for on every frame.
  #cards: { width: number; lines: string[] } | undefined;
  #latestTicket = 0;
  readonly #timer = setInterval(() => void this.scan(), SCAN_MS);

  constructor(
    private readonly tui: FocusTui,
    private readonly theme: Theme,
    private readonly read: () => ReturnType<typeof readTaskFolder>,
    private readonly close: () => void,
    // Whether the user asked for the panel, rather than session start opening it.
    private isRequested: boolean,
  ) {}

  // Pi hands over the handle once it shows the panel.
  show(handle: OverlayHandle): void {
    this.#handle = handle;

    if (this.isRequested) this.#takeKeyboard();
  }

  // Pi asks on every render whether the panel shows at the terminal's width.
  isVisibleAt(columns: number): boolean {
    return this.isRequested || columns >= MIN_COLUMNS;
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
    if (this.#handle === undefined || this.#handle.isFocused()) return;
    this.#editor = this.tui.getFocusedComponent();
    this.#handle.focus();
  }

  get focused(): boolean {
    return this.#handle?.isFocused() === true;
  }

  // Pi sets this when the keyboard moves. After another component takes the keyboard, Pi would give
  // it back to the panel later, so the panel lets go of it once Pi has finished the move.
  set focused(isFocused: boolean) {
    if (isFocused) return;
    queueMicrotask(() => {
      if (!this.focused) this.#handle?.unfocus();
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

    this.#files = files;
    this.#groups = buildProgress(files).groups;
    this.#cards = undefined;
    this.tui.requestRender();
  }

  render(width: number): string[] {
    return [this.#header(width), ...this.#lines(width)].slice(0, this.#freeRows());
  }

  handleInput(data: string): void {
    const isClosing = matchesKey(data, "q");

    if (!isClosing && !matchesKey(data, "escape")) return;
    this.#handle?.unfocus({ target: this.#editor });

    if (isClosing) this.close();
  }

  invalidate(): void {
    this.#cards = undefined;
  }

  dispose(): void {
    clearInterval(this.#timer);
  }

  #header(width: number): string {
    const keys = this.focused ? KEYS : "";
    const room = Math.max(1, width - TITLE.length);

    return this.theme.bold(TITLE) + this.theme.fg("dim", keys.padStart(room));
  }

  #lines(width: number): string[] {
    if (this.#groups === undefined) return [];

    if (this.#groups.length === 0) {
      return [this.theme.fg("dim", NO_TASKS_MESSAGE)];
    }

    if (this.#cards?.width !== width) {
      this.#cards = { width, lines: drawGroups(this.#groups, this.theme, width) };
    }

    return this.#cards.lines;
  }

  // Fullscreen mode docks every child after the first, the chat, at the bottom of the terminal.
  #freeRows(): number {
    const { children, mode, terminal } = this.tui;

    if (mode !== "fullscreen") return terminal.rows;
    const docked = children.slice(1).map((child) => child.render(terminal.columns).length);

    return Math.max(0, terminal.rows - docked.reduce((sum, rows) => sum + rows, 0));
  }
}
