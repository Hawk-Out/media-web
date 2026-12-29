import type { AttendanceStatus, EventType, GearStatus, MemberTag, TaskStatus } from "@prisma/client";

/** Every event is either a Test or a Shoot. That is what the calendar shows. */
export type EventKind = "Test" | "Shoot";

/** Colours per kind. Test = sky blue, Shoot = Mars orange (the brand colour). */
export const KIND_STYLE: Record<EventKind, { dot: string; chip: string; text: string; ring: string; picked: string; soft: string }> = {
  Test: {
    dot: "bg-sky-400",
    chip: "bg-sky-500/20 text-sky-100 ring-1 ring-inset ring-sky-400/45 hover:bg-sky-500/35",
    text: "text-sky-300",
    ring: "ring-sky-400/50",
    picked: "has-[:checked]:ring-sky-400/60",
    soft: "from-sky-500/25",
  },
  Shoot: {
    dot: "bg-mars-500",
    chip: "bg-mars-500/20 text-mars-100 ring-1 ring-inset ring-mars-400/50 hover:bg-mars-500/35",
    text: "text-mars-300",
    ring: "ring-mars-400/50",
    picked: "has-[:checked]:ring-mars-400/60",
    soft: "from-mars-500/25",
  },
};

/** The two types offered when posting an event. */
export const EVENT_KINDS: { value: EventType; kind: EventKind; hint: string }[] = [
  { value: "TEST", kind: "Test", hint: "Rover runs, autonomous or communication tests" },
  { value: "SHOOT", kind: "Shoot", hint: "Reels, 2-minute films, documentation days" },
];

// Older, more specific types. Events saved with them still work and show as Test or Shoot.
export const EVENT_TYPES: { value: EventType; label: string; kind: EventKind; color: string }[] = [
  { value: "TEST", label: "Test", kind: "Test", color: KIND_STYLE.Test.dot },
  { value: "SHOOT", label: "Shoot", kind: "Shoot", color: KIND_STYLE.Shoot.dot },
  { value: "AUTONOMOUS_TEST", label: "Autonomous test", kind: "Test", color: KIND_STYLE.Test.dot },
  { value: "COMMUNICATION_TEST", label: "Communication test", kind: "Test", color: KIND_STYLE.Test.dot },
  { value: "OTHER_TEST", label: "Other test", kind: "Test", color: KIND_STYLE.Test.dot },
  { value: "ROBOTICS_2MIN_SHOOT", label: "2-min robotics shoot", kind: "Shoot", color: KIND_STYLE.Shoot.dot },
  { value: "REELS_SHOOT", label: "Reels shoot", kind: "Shoot", color: KIND_STYLE.Shoot.dot },
  { value: "DOCUMENTATION_SHOOT", label: "Documentation shoot", kind: "Shoot", color: KIND_STYLE.Shoot.dot },
  { value: "OTHER_SHOOT", label: "Other shoot", kind: "Shoot", color: KIND_STYLE.Shoot.dot },
];

/** The kinds of work shown on the landing page ("We shoot" / "Around"). */
export const SHOWCASE_TYPES = EVENT_TYPES.filter((t) => t.value !== "TEST" && t.value !== "SHOOT");

export function eventKind(t: EventType): EventKind {
  return EVENT_TYPES.find((e) => e.value === t)?.kind ?? (String(t).endsWith("SHOOT") ? "Shoot" : "Test");
}
export function eventTypeLabel(t: EventType) {
  return EVENT_TYPES.find((e) => e.value === t)?.label ?? t;
}
export function eventTypeColor(t: EventType) {
  return KIND_STYLE[eventKind(t)].dot;
}

export const TAGS: { value: MemberTag; label: string }[] = [
  { value: "TEAM_LEAD", label: "Team lead" },
  { value: "MEMBER", label: "Member" },
  { value: "ASSOCIATE_MEMBER", label: "Associate member" },
  { value: "INTERN", label: "Intern" },
];
/** One step up: Intern → Associate member → Member. Team lead is set by the admin only. */
export const NEXT_TAG: Partial<Record<MemberTag, MemberTag>> = { INTERN: "ASSOCIATE_MEMBER", ASSOCIATE_MEMBER: "MEMBER" };

export function tagLabel(t: MemberTag) {
  return TAGS.find((x) => x.value === t)?.label ?? t;
}
/** "Admin" for the admin account, otherwise the team role. */
export function roleLabel(t: MemberTag | "ADMIN") {
  return t === "ADMIN" ? "Admin" : tagLabel(t);
}

/** Profile skills people can pick (Profile page). */
export const SKILLS = ["Camera", "Editing", "Drone", "Design", "Writing", "Sound", "Lighting", "Photography", "Presenting", "Social media", "Motion graphics", "Directing"];

export const ATTENDANCE: { value: AttendanceStatus; label: string }[] = [
  { value: "PRESENT", label: "Present" },
  { value: "LATE", label: "Late" },
  { value: "ABSENT", label: "Absent" },
  { value: "EXCUSED", label: "Excused" },
];
export function attendanceLabel(s: AttendanceStatus) {
  return ATTENDANCE.find((x) => x.value === s)?.label ?? s;
}

export const TASK_STATUS: { value: TaskStatus; label: string; tone: string }[] = [
  { value: "TODO", label: "To do", tone: "bg-white/10 text-slate-200 ring-white/15" },
  { value: "IN_PROGRESS", label: "In progress", tone: "bg-sky-500/15 text-sky-100 ring-sky-400/30" },
  { value: "SUBMITTED_FOR_REVIEW", label: "Waiting for review", tone: "bg-amber-500/15 text-amber-100 ring-amber-400/35" },
  { value: "CHANGES_REQUESTED", label: "Changes requested", tone: "bg-rose-500/15 text-rose-100 ring-rose-400/35" },
  { value: "COMPLETED", label: "Completed", tone: "bg-emerald-500/15 text-emerald-100 ring-emerald-400/35" },
  // Tasks marked Done before review existed read as Completed.
  { value: "DONE", label: "Completed", tone: "bg-emerald-500/15 text-emerald-100 ring-emerald-400/35" },
];
export function taskStatusLabel(s: TaskStatus) {
  return TASK_STATUS.find((x) => x.value === s)?.label ?? s;
}
export function taskStatusTone(s: TaskStatus) {
  return TASK_STATUS.find((x) => x.value === s)?.tone ?? "bg-white/10 text-slate-200 ring-white/15";
}
export const isFinished = (s: TaskStatus) => s === "COMPLETED" || s === "DONE";
/** Sort order for task lists: what needs action first, finished last. */
export const TASK_ORDER: TaskStatus[] = ["CHANGES_REQUESTED", "SUBMITTED_FOR_REVIEW", "IN_PROGRESS", "TODO", "COMPLETED", "DONE"];

export const GEAR_STATUS: { value: GearStatus; label: string; tone: string }[] = [
  { value: "PENDING", label: "Waiting for review", tone: "bg-amber-500/15 text-amber-100 ring-amber-400/35" },
  { value: "APPROVED", label: "Approved, not bought yet", tone: "bg-sky-500/15 text-sky-100 ring-sky-400/30" },
  { value: "PURCHASED", label: "Purchased", tone: "bg-emerald-500/15 text-emerald-100 ring-emerald-400/35" },
  { value: "REJECTED", label: "Not approved", tone: "bg-rose-500/15 text-rose-100 ring-rose-400/35" },
];
export function gearStatusLabel(s: GearStatus) {
  return GEAR_STATUS.find((x) => x.value === s)?.label ?? s;
}
export function gearStatusTone(s: GearStatus) {
  return GEAR_STATUS.find((x) => x.value === s)?.tone ?? "";
}

export const COMPONENT_CATEGORIES = ["Camera", "Lens", "Light", "Accessories", "Stand / rig", "Robot part", "Cable / power", "Other"];
export const COMPLAINT_CATEGORIES = ["Teamwork", "Equipment", "Schedule", "Leadership", "Safety", "Other"];
