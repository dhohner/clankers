import type { TaskGroup, TaskMarker } from "../../types";

// The theme colors the marks use, which both Claude Code and Pi can show.
export type MarkColor = "success" | "warning" | "error" | "suggestion" | "inactive";

// How a task with this marker draws: its row glyph, the color of the glyph and
// of its tape segment, a heavy or a light segment, and its row title's emphasis
// and wrapping.
type MarkStyle = {
  glyph: string;
  color: MarkColor;
  isHeavy: boolean;
  title: "dim" | "bold" | "plain";
  wrap: "truncate-end" | "wrap";
};

export const MARKS: Record<TaskMarker, MarkStyle> = {
  done: { glyph: "✓", color: "success", isHeavy: true, title: "dim", wrap: "truncate-end" },
  running: { glyph: "●", color: "warning", isHeavy: true, title: "bold", wrap: "wrap" },
  failed: { glyph: "✗", color: "error", isHeavy: true, title: "plain", wrap: "wrap" },
  ready: { glyph: "○", color: "suggestion", isHeavy: false, title: "plain", wrap: "wrap" },
  waiting: { glyph: "·", color: "inactive", isHeavy: false, title: "dim", wrap: "truncate-end" },
  invalid: { glyph: "!", color: "error", isHeavy: true, title: "plain", wrap: "wrap" },
};

// A card's border shows a failure first, then work under way, then a finished group.
export function cardColor(group: TaskGroup): MarkColor {
  const markers = new Set(group.rows.map((row) => row.marker));
  if (group.isUnreadable || markers.has("failed") || markers.has("invalid")) return "error";
  if (markers.has("running")) return "warning";
  if (group.rows.length > 0 && group.done === group.rows.length) return "success";
  return "inactive";
}
