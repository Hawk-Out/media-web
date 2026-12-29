import "server-only";
import type { Attendance, Component, Event, GearRequest, GearRequestEvent, NeededItem, SarShoot, Task, User } from "@prisma/client";
import { attendanceLabel, eventKind, gearStatusLabel, tagLabel, taskStatusLabel } from "./labels";
import type { Cell, Column, SheetData } from "./xlsx";
import { footageKind, sarStatusLabel } from "./sar";

/**
 * What goes in the Excel workbook (/export/workbook). To match your own spreadsheet, change the
 * sheet names, column headers, order and widths here: each column is a header plus a function that
 * picks the value from one row. Nothing else needs to change.
 */

type Col<T> = Column & { value: (row: T) => Cell };
const sheet = <T,>(name: string, cols: Col<T>[], rows: T[], totals?: Cell[]): SheetData => ({
  name,
  columns: cols.map(({ header, width, type }) => ({ header, width, type })),
  rows: rows.map((r) => cols.map((c) => c.value(r))),
  totals,
});
const yesNo = (b: boolean) => (b ? "Yes" : "No");
const price = (i: NeededItem) => (i.priceRm === null ? null : Number(i.priceRm));

// ---------- Tasks ----------
type TaskRow = Task & { assignee: User | null };
const TASK_COLUMNS: Col<TaskRow>[] = [
  { header: "Task", width: 36, value: (t) => t.title },
  { header: "Details", width: 44, value: (t) => t.details },
  { header: "Assigned to", width: 22, value: (t) => (t.assignee ? t.assignee.name || t.assignee.email : "Open (anyone)") },
  { header: "Role", width: 12, value: (t) => (t.assignee ? tagLabel(t.assignee.tag) : "") },
  { header: "Status", width: 19, value: (t) => taskStatusLabel(t.status) },
  { header: "Due", width: 14, type: "date", value: (t) => t.dueDate },
  { header: "Given by", width: 18, value: (t) => t.assignedBy },
  { header: "Latest submission", width: 40, value: (t) => t.submission },
  { header: "Submission link", width: 36, value: (t) => t.submissionLink },
  { header: "Review feedback", width: 36, value: (t) => t.reviewNote },
  { header: "Created", width: 14, type: "date", value: (t) => t.createdAt },
];
export const tasksSheet = (rows: TaskRow[]) => sheet("Tasks", TASK_COLUMNS, rows);

// ---------- Components we have ----------
const COMPONENT_COLUMNS: Col<Component>[] = [
  { header: "Component", width: 32, value: (c) => c.name },
  { header: "Category", width: 16, value: (c) => c.category },
  { header: "Where it's kept", width: 26, value: (c) => c.location },
  { header: "Note", width: 44, value: (c) => c.note },
  { header: "Photo", width: 50, value: (c) => (c.imageUrl && /^https?:\/\//.test(c.imageUrl) ? c.imageUrl : "") },
  { header: "Added", width: 14, type: "date", value: (c) => c.createdAt },
];
export const componentsSheet = (rows: Component[]) => sheet("Components", COMPONENT_COLUMNS, rows);

// ---------- Gear requests ----------
const est = (r: GearRequest) => (r.estPrice === null ? null : Number(r.estPrice));
const GEAR_COLUMNS: Col<GearRequest>[] = [
  { header: "Item", width: 30, value: (r) => r.itemName },
  { header: "Qty", width: 7, type: "number", value: (r) => r.quantity },
  { header: "Price each, about (BDT)", width: 20, type: "taka", value: est },
  { header: "Total (BDT)", width: 15, type: "taka", value: (r) => (est(r) === null ? null : est(r)! * r.quantity) },
  { header: "Status", width: 22, value: (r) => gearStatusLabel(r.status) },
  { header: "In inventory", width: 12, value: (r) => yesNo(!!r.inventoryId) },
  { header: "Why", width: 40, value: (r) => r.reason },
  { header: "Asked by", width: 18, value: (r) => r.requestedByName },
  { header: "Asked on", width: 14, type: "date", value: (r) => r.createdAt },
  { header: "Review note", width: 30, value: (r) => r.reviewNote },
  { header: "Link", width: 40, value: (r) => r.link },
];
export function gearRequestsSheet(rows: GearRequest[]) {
  const approved = rows.filter((r) => r.status === "APPROVED").reduce((s, r) => s + (est(r) ?? 0) * r.quantity, 0);
  return sheet("Gear requests", GEAR_COLUMNS, rows, ["Approved, not bought", null, null, approved]);
}

// ---------- Purchase history (team leads and the admin) ----------
type HistRow = GearRequestEvent & { request: GearRequest };
const HISTORY_COLUMNS: Col<HistRow>[] = [
  { header: "When", width: 20, type: "datetime", value: (h) => h.createdAt },
  { header: "Item", width: 30, value: (h) => h.request.itemName },
  { header: "From", width: 22, value: (h) => (h.fromStatus ? gearStatusLabel(h.fromStatus) : "") },
  { header: "To", width: 22, value: (h) => gearStatusLabel(h.toStatus) },
  { header: "By", width: 18, value: (h) => h.byName },
  { header: "Note", width: 36, value: (h) => h.note },
];
export const purchaseHistorySheet = (rows: HistRow[]) => sheet("Purchase history", HISTORY_COLUMNS, rows);

// ---------- The older to-buy list (only added while it has rows) ----------
const BUY_COLUMNS: Col<NeededItem>[] = [
  { header: "Item", width: 32, value: (i) => i.name },
  { header: "Qty", width: 7, type: "number", value: (i) => i.quantity },
  { header: "Price each (BDT)", width: 17, type: "taka", value: price },
  { header: "Total (BDT)", width: 15, type: "taka", value: (i) => (price(i) === null ? null : price(i)! * i.quantity) },
  { header: "Bought", width: 9, value: (i) => yesNo(i.bought) },
  { header: "Bought on", width: 14, type: "date", value: (i) => i.boughtAt },
  { header: "Asked by", width: 18, value: (i) => i.requestedBy },
  { header: "Link", width: 40, value: (i) => i.link },
];
export function toBuySheet(rows: NeededItem[]) {
  const total = (items: NeededItem[]) => items.reduce((s, i) => s + (price(i) ?? 0) * i.quantity, 0);
  const left = total(rows.filter((i) => !i.bought));
  const spent = total(rows.filter((i) => i.bought));
  // Totals row sits under the "Total (BDT)" column.
  return sheet("To buy", BUY_COLUMNS, rows, ["Still to buy", null, null, left, `Bought: ৳${spent.toFixed(2)}`]);
}

// ---------- Attendance: one row per event and person ----------
type AttRow = { event: Event; user: User; mark: Attendance | null };
const ATTENDANCE_COLUMNS: Col<AttRow>[] = [
  { header: "Date", width: 20, type: "datetime", value: (r) => r.event.startsAt },
  { header: "Event", width: 34, value: (r) => r.event.title },
  { header: "Type", width: 8, value: (r) => eventKind(r.event.type) },
  { header: "Member", width: 22, value: (r) => r.user.name || r.user.email },
  { header: "Role", width: 12, value: (r) => tagLabel(r.user.tag) },
  { header: "Attendance", width: 13, value: (r) => (r.mark ? attendanceLabel(r.mark.status) : "Not marked") },
  { header: "Came", width: 8, value: (r) => (r.mark ? yesNo(r.mark.status === "PRESENT" || r.mark.status === "LATE") : "") },
];
export const attendanceSheet = (rows: AttRow[]) => sheet("Attendance", ATTENDANCE_COLUMNS, rows);

// ---------- Attendance summary: one row per person ----------
type SumRow = { user: User; present: number; late: number; absent: number; excused: number };
const SUMMARY_COLUMNS: Col<SumRow>[] = [
  { header: "Member", width: 22, value: (r) => r.user.name || r.user.email },
  { header: "Role", width: 12, value: (r) => tagLabel(r.user.tag) },
  { header: "Present", width: 9, type: "number", value: (r) => r.present },
  { header: "Late", width: 7, type: "number", value: (r) => r.late },
  { header: "Absent", width: 8, type: "number", value: (r) => r.absent },
  { header: "Excused", width: 9, type: "number", value: (r) => r.excused },
  { header: "Attendance rate", width: 15, value: (r) => { const n = r.present + r.late + r.absent + r.excused; return n ? `${Math.round(((r.present + r.late) / n) * 100)}%` : "No records"; } },
];
export const attendanceSummarySheet = (rows: SumRow[]) => sheet("Attendance summary", SUMMARY_COLUMNS, rows);

// ---------- SAR shoots (System Analysis and Review videos) ----------
// A first guess at the columns. If the team has its own sheet, match it here: rename, reorder,
// drop or widen columns, and the download follows.
const SAR_COLUMNS: Col<SarShoot>[] = [
  { header: "Test / shoot date", width: 20, type: "datetime", value: (r) => r.date },
  { header: "Sub-team", width: 16, value: (r) => r.subTeam },
  { header: "What we film", width: 40, value: (r) => r.topic },
  { header: "Place", width: 18, value: (r) => r.place },
  { header: "Crew", width: 32, value: (r) => r.crew },
  { header: "Status", width: 15, value: (r) => sarStatusLabel(r.status) },
  { header: "Footage is in", width: 12, value: (r) => (footageKind(r.footage) === "link" ? "Drive / link" : footageKind(r.footage) === "path" ? "PC folder" : "") },
  { header: "Footage location", width: 60, value: (r) => r.footage },
  { header: "Notes", width: 44, value: (r) => r.notes },
  { header: "Added by", width: 18, value: (r) => r.createdByName },
  { header: "Last changed", width: 20, type: "datetime", value: (r) => r.updatedAt },
];
export const sarSheet = (rows: SarShoot[]) => sheet("SAR shoots", SAR_COLUMNS, rows);
