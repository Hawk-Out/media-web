import { db } from "@/lib/db";
import { getViewer } from "@/lib/auth";
import { env } from "@/lib/env";
import { localDayKey } from "@/lib/dates";
import { buildWorkbook, type SheetData } from "@/lib/xlsx";
import { attendanceSheet, attendanceSummarySheet, componentsSheet, gearRequestsSheet, purchaseHistorySheet, sarSheet, tasksSheet, toBuySheet } from "@/lib/export-columns";

/**
 * Excel workbook download.
 * - Team leads and the admin: Tasks, SAR shoots, Components, Gear requests, Purchase history, Attendance and Attendance summary.
 * - Members: SAR shoots, Components and Gear requests. Interns: none here (everyone gets the SAR sheet at /export/sar).
 * The older To buy sheet is added only while that list still has rows.
 * Ratings and complaints are never included. Column layout: lib/export-columns.ts.
 */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer || (viewer.kind === "user" && viewer.user.status !== "APPROVED")) {
    return new Response("Not signed in", { status: 401 });
  }
  if (!viewer.perms.exportGear) return new Response("Your role can't download the workbook.", { status: 403 });
  const all = viewer.perms.exportAll;

  const [components, needed, requests, sar] = await Promise.all([
    db.component.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.neededItem.findMany({ orderBy: [{ bought: "asc" }, { createdAt: "desc" }] }),
    db.gearRequest.findMany({ orderBy: { createdAt: "desc" } }),
    db.sarShoot.findMany({ orderBy: { date: "asc" } }),
  ]);
  const sheets: SheetData[] = [];
  const gear = () => [componentsSheet(components), gearRequestsSheet(requests), ...(needed.length ? [toBuySheet(needed)] : [])];

  if (all) {
    const [tasks, events, members, marks, history] = await Promise.all([
      db.task.findMany({ include: { assignee: true }, orderBy: [{ status: "asc" }, { dueDate: "asc" }] }),
      db.event.findMany({ where: { startsAt: { lt: new Date() } }, orderBy: { startsAt: "desc" } }),
      db.user.findMany({ where: { status: "APPROVED" }, orderBy: [{ tag: "asc" }, { name: "asc" }] }),
      db.attendance.findMany(),
      db.gearRequestEvent.findMany({ include: { request: true }, orderBy: { createdAt: "desc" } }),
    ]);
    const markOf = new Map(marks.map((m) => [`${m.eventId}:${m.userId}`, m]));
    const attRows = events.flatMap((event) => members.map((user) => ({ event, user, mark: markOf.get(`${event.id}:${user.id}`) ?? null })));
    const summary = members.map((user) => {
      const mine = marks.filter((m) => m.userId === user.id);
      const n = (s: string) => mine.filter((m) => m.status === s).length;
      return { user, present: n("PRESENT"), late: n("LATE"), absent: n("ABSENT"), excused: n("EXCUSED") };
    });
    sheets.push(tasksSheet(tasks), sarSheet(sar));
    sheets.push(...gear(), purchaseHistorySheet(history));
    sheets.push(attendanceSheet(attRows), attendanceSummarySheet(summary));
  } else {
    sheets.push(sarSheet(sar), ...gear());
  }

  const file = buildWorkbook(sheets, env.tzOffset);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="umrt-media-${all ? "workbook" : "gear"}-${localDayKey(new Date())}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
