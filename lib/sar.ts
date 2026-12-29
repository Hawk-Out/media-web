/**
 * SAR shoot tracker (System Analysis and Review videos for the rover).
 * Sub-teams and statuses are plain lists: add, rename or reorder them here and the page, the
 * form, the filters, the calendar and the Excel sheet all follow. Saved rows keep the text they
 * were saved with, so renaming a sub-team doesn't break old rows (they show as they were saved).
 *
 * These lists are a first guess until the team confirms them.
 */

export const SAR_SUB_TEAMS = [
  { name: "Autonomous", tone: "#38bdf8" },
  { name: "Arm", tone: "#f472b6" },
  { name: "Science", tone: "#a3e635" },
  { name: "Communication", tone: "#facc15" },
  { name: "Electrical", tone: "#fb923c" },
  { name: "Mechanical", tone: "#c084fc" },
  { name: "Whole team", tone: "#f7941d" },
] as const;

export const SAR_STATUSES = [
  { value: "PLANNED", label: "Planned", tone: "#94a3b8" },
  { value: "SHOT", label: "Shot", tone: "#38bdf8" },
  { value: "SAVED", label: "Footage saved", tone: "#2dd4bf" },
  { value: "EDITING", label: "Editing", tone: "#facc15" },
  { value: "REVIEW", label: "In review", tone: "#c084fc" },
  { value: "DONE", label: "Done", tone: "#4ade80" },
] as const;

export type SarStatus = (typeof SAR_STATUSES)[number]["value"];

export const sarTeamTone = (name: string) => SAR_SUB_TEAMS.find((t) => t.name === name)?.tone ?? "#94a3b8";
export const sarStatusLabel = (v: string) => SAR_STATUSES.find((s) => s.value === v)?.label ?? v;
export const sarStatusTone = (v: string) => SAR_STATUSES.find((s) => s.value === v)?.tone ?? "#94a3b8";

/** A footage location is a web link (opens in a new tab) or anything else: a folder path on a PC. */
export function footageKind(v: string | null | undefined): "link" | "path" | null {
  if (!v) return null;
  return /^https?:\/\//i.test(v.trim()) ? "link" : "path";
}
