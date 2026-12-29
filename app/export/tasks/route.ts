import { db } from "@/lib/db";
import { getViewer } from "@/lib/auth";
import { env } from "@/lib/env";
import { localDayKey } from "@/lib/dates";
import { buildWorkbook } from "@/lib/xlsx";
import { tasksSheet } from "@/lib/export-columns";
import { TASK_ORDER } from "@/lib/labels";

/**
 * Every task as an Excel file, for the people who see "All tasks" on /tasks
 * (team leads, members and the admin). Columns: lib/export-columns.ts.
 */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer || (viewer.kind === "user" && viewer.user.status !== "APPROVED")) {
    return new Response("Not signed in", { status: 401 });
  }
  if (!viewer.perms.giveTasks) return new Response("Your role can't download the task list.", { status: 403 });

  const tasks = await db.task.findMany({ include: { assignee: true }, orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }] });
  // Same order as the page: what needs action first, finished last (Prisma sorts the enum alphabetically).
  tasks.sort((a, b) => TASK_ORDER.indexOf(a.status) - TASK_ORDER.indexOf(b.status));
  const file = buildWorkbook([tasksSheet(tasks)], env.tzOffset);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="umrt-tasks-${localDayKey(new Date())}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
