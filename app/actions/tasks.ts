"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { TaskStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { actorOf, requireAdmin, requireManager, requirePerm, requireViewer, type Viewer } from "@/lib/auth";
import { sendMail } from "@/lib/mail";
import { env } from "@/lib/env";
import { fmtDate, parseLocalDate } from "@/lib/dates";
import { optStr, safeUrl, str } from "@/lib/validate";

/*
 * Task flow:
 *   To do ──(assignee starts)──▶ In progress ──(assignee submits)──▶ Waiting for review
 *   Waiting for review ──(team lead / admin approves)──▶ Completed
 *   Waiting for review ──(team lead / admin asks for changes, with feedback)──▶ Changes requested ──▶ (resubmit)
 * Members and interns can never mark their own work completed. Nobody reviews their own submission.
 * Every step is written to TaskEvent, so the whole history of submissions and feedback stays.
 */

const done: (path?: string, q?: string) => never = (path = "/tasks", q = "") => {
  revalidatePath("/tasks");
  revalidatePath("/");
  redirect(q ? `${path}?${q}` : path);
};
// A change to a task already on the page refreshes it in place, so the screen doesn't jump.
const refresh = () => {
  revalidatePath("/tasks");
  revalidatePath("/");
};

async function log(taskId: string, viewer: Viewer, kind: string, extra: { note?: string | null; link?: string | null } = {}) {
  await db.taskEvent.create({ data: { taskId, kind, note: extra.note ?? null, link: extra.link ?? null, ...actorOf(viewer) } });
}

/** Team leads give tasks to members and interns (the admin to anyone), or post an open task members can pick up. */
export async function assignTask(fd: FormData) {
  const viewer = await requireManager();
  const assigneeId = str(fd, "assigneeId", 50);
  const title = str(fd, "title", 200);
  const details = optStr(fd, "details", 5000);
  const dueDate = parseLocalDate(str(fd, "dueDate"));
  const open = assigneeId === "__open__";
  const assignee = open ? null : await db.user.findFirst({ where: { id: assigneeId, status: "APPROVED" } });
  if ((!open && !assignee) || !title) done("/tasks", "error=missing");
  if (assignee && !viewer.perms.admin && assignee.tag === "TEAM_LEAD") done("/tasks", "error=leadtarget");

  const task = await db.task.create({ data: { title, details, dueDate, assigneeId: assignee?.id ?? null, assignedBy: actorOf(viewer).byName, status: "TODO" } });
  await log(task.id, viewer, open ? "posted as open task" : "assigned");
  if (assignee) {
    await sendMail({
      to: assignee.email,
      subject: `New task: ${task.title}`,
      text: [
        `Hi ${assignee.name || ""},`.trim(),
        `\n${actorOf(viewer).byName} gave you a task: ${task.title}`,
        task.dueDate ? `Due: ${fmtDate(task.dueDate)}` : "",
        task.details ? `\n${task.details}` : "",
        `\nSee your tasks: ${env.appUrl}/tasks`,
      ].filter(Boolean).join("\n"),
    }).catch((e) => console.error("Task email failed:", e));
  }
  done("/tasks", open ? "ok=open" : "ok=assigned");
}

/** Members (not associate members or interns) take an open task for themselves. */
export async function pickUpTask(fd: FormData) {
  const viewer = await requirePerm("pickUpTasks");
  if (viewer.kind !== "user") done();
  const id = str(fd, "id", 50);
  // Only an open, unfinished task can be picked up, so two people can't grab the same one.
  const { count } = await db.task.updateMany({ where: { id, assigneeId: null, status: "TODO" }, data: { assigneeId: viewer.user.id } });
  if (!count) done("/tasks", "error=taken");
  await log(id, viewer, "picked up");
  refresh();
}

/** The person on the task starts it. */
export async function startTask(fd: FormData) {
  const viewer = await requireViewer();
  if (viewer.kind !== "user") done();
  const id = str(fd, "id", 50);
  const { count } = await db.task.updateMany({
    where: { id, assigneeId: viewer.user.id, status: { in: ["TODO", "CHANGES_REQUESTED"] } },
    data: { status: "IN_PROGRESS" },
  });
  if (count) await log(id, viewer, "started");
  refresh();
}

/** The person on the task hands in their work with a short report and/or a link. */
export async function submitTask(fd: FormData) {
  const viewer = await requireViewer();
  if (viewer.kind !== "user") done();
  const id = str(fd, "id", 50);
  const report = optStr(fd, "report", 5000);
  const rawLink = optStr(fd, "link", 1000);
  const link = safeUrl(rawLink);
  if (rawLink && !link) done("/tasks", "error=link");
  if (!report && !link) done("/tasks", "error=report");
  const task = await db.task.findUnique({ where: { id } });
  if (!task || task.assigneeId !== viewer.user.id) done("/tasks", "error=notyours");
  const from: TaskStatus[] = ["TODO", "IN_PROGRESS", "CHANGES_REQUESTED"];
  const { count } = await db.task.updateMany({
    where: { id, assigneeId: viewer.user.id, status: { in: from } },
    data: { status: "SUBMITTED_FOR_REVIEW", submission: report, submissionLink: link },
  });
  if (!count) done("/tasks", "error=state");
  await log(id, viewer, task.status === "CHANGES_REQUESTED" ? "resubmitted" : "submitted", { note: report, link });
  refresh();
}

/** Team lead or admin: approve the work (Completed) or ask for changes (feedback is required). */
export async function reviewTask(fd: FormData) {
  const viewer = await requireManager();
  const id = str(fd, "id", 50);
  const decision = str(fd, "decision", 20);
  const note = optStr(fd, "note", 3000);
  const task = await db.task.findUnique({ where: { id } });
  if (!task || task.status !== "SUBMITTED_FOR_REVIEW") done("/tasks", "error=state");
  if (viewer.kind === "user" && task.assigneeId === viewer.user.id) done("/tasks", "error=ownwork");
  if (decision === "approve") {
    await db.task.updateMany({ where: { id, status: "SUBMITTED_FOR_REVIEW" }, data: { status: "COMPLETED", reviewNote: note } });
    await log(id, viewer, "approved", { note });
    return refresh();
  }
  if (decision === "changes") {
    if (!note) done("/tasks", "error=feedback");
    await db.task.updateMany({ where: { id, status: "SUBMITTED_FOR_REVIEW" }, data: { status: "CHANGES_REQUESTED", reviewNote: note } });
    await log(id, viewer, "changes requested", { note });
    if (task.assigneeId) {
      const person = await db.user.findUnique({ where: { id: task.assigneeId } });
      if (person) {
        await sendMail({
          to: person.email,
          subject: `Changes asked on: ${task.title}`,
          text: `${actorOf(viewer).byName} asked for changes on "${task.title}":\n\n${note}\n\nSee it: ${env.appUrl}/tasks`,
        }).catch((e) => console.error("Review email failed:", e));
      }
    }
    return refresh();
  }
  done("/tasks", "error=state");
}

export async function deleteTask(fd: FormData) {
  await requireAdmin();
  await db.task.deleteMany({ where: { id: str(fd, "id", 50) } });
  refresh();
}
