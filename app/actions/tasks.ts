"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { TaskStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { actorOf, requireAdmin, requireManager, requirePerm, requireViewer, type Viewer } from "@/lib/auth";
import { sendMail } from "@/lib/mail";
import { notify } from "@/lib/notify";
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

/** Who a viewer may give a task to: the admin to anyone approved; team leads and members to
 *  members, associate members and interns, never to a team lead or to themselves. */
function targetError(viewer: Viewer, person: { id: string; tag: string }) {
  if (viewer.perms.admin) return null;
  if (viewer.kind === "user" && person.id === viewer.user.id) return "self";
  if (person.tag === "TEAM_LEAD") return "leadtarget";
  return null;
}

async function emailAssignee(viewer: Viewer, person: { email: string; name: string | null }, task: { title: string; dueDate: Date | null; details: string | null }) {
  await sendMail({
    to: person.email,
    subject: `New task: ${task.title}`,
    text: [
      `Hi ${person.name || ""},`.trim(),
      `\n${actorOf(viewer).byName} gave you a task: ${task.title}`,
      task.dueDate ? `Due: ${fmtDate(task.dueDate)}` : "",
      task.details ? `\n${task.details}` : "",
      `\nSee your tasks: ${env.appUrl}/tasks`,
    ].filter(Boolean).join("\n"),
  }).catch((e) => console.error("Task email failed:", e));
}

/** Team leads and members give tasks to members, associate members and interns (the admin to anyone),
 *  or post an open task members can pick up. */
export async function assignTask(fd: FormData) {
  const viewer = await requirePerm("giveTasks");
  const assigneeId = str(fd, "assigneeId", 50);
  const title = str(fd, "title", 200);
  const details = optStr(fd, "details", 5000);
  const dueDate = parseLocalDate(str(fd, "dueDate"));
  const open = assigneeId === "__open__";
  const assignee = open ? null : await db.user.findFirst({ where: { id: assigneeId, status: "APPROVED" } });
  if ((!open && !assignee) || !title) done("/tasks", "error=missing");
  const bad = assignee ? targetError(viewer, assignee) : null;
  if (bad) done("/tasks", `error=${bad}`);

  const task = await db.task.create({ data: { title, details, dueDate, assigneeId: assignee?.id ?? null, assignedBy: actorOf(viewer).byName, status: "TODO" } });
  await log(task.id, viewer, open ? "posted as open task" : "assigned");
  const from = `From ${actorOf(viewer).byName}${dueDate ? ` · due ${fmtDate(dueDate)}` : ""}`;
  if (assignee) {
    await notify([assignee.id], { kind: "task", title: `New task: ${title}`, body: from, href: "/tasks" }, viewer);
    await emailAssignee(viewer, assignee, task);
  } else await notify("pickers", { kind: "task", title: `Open task: ${title}`, body: `${from} · anyone can pick it up`, href: "/tasks" }, viewer);
  done("/tasks", open ? "ok=open" : "ok=assigned");
}

/**
 * Team leads, members and the admin edit a task: title, details, due date and, until it is started,
 * who it is for. Leads and members can't edit a task that is for a team lead or for themselves
 * (so nobody moves their own due date). Every edit goes into the task's history.
 */
export async function editTask(fd: FormData) {
  const viewer = await requirePerm("giveTasks");
  const id = str(fd, "id", 50);
  const task = await db.task.findUnique({ where: { id }, include: { assignee: true } });
  if (!task) done("/tasks", "error=state");
  if (task.assignee) {
    const bad = targetError(viewer, task.assignee);
    if (bad) done("/tasks", `error=${bad === "self" ? "ownedit" : "leadedit"}`);
  }
  const title = str(fd, "title", 200);
  if (!title) done("/tasks", "error=missing");
  const details = optStr(fd, "details", 5000);
  const dueDate = parseLocalDate(str(fd, "dueDate"));

  // The person can only change before work starts; after that the field isn't sent at all.
  const raw = fd.has("assigneeId") ? str(fd, "assigneeId", 50) : null;
  let assigneeId = task.assigneeId;
  let newPerson: { id: string; tag: string; email: string; name: string | null } | null = null;
  if (raw !== null && raw !== (task.assigneeId ?? "__open__")) {
    if (task.status !== "TODO") done("/tasks", "error=locked");
    if (raw === "__open__") assigneeId = null;
    else {
      newPerson = await db.user.findFirst({ where: { id: raw, status: "APPROVED" } });
      if (!newPerson) done("/tasks", "error=missing");
      const bad = targetError(viewer, newPerson);
      if (bad) done("/tasks", `error=${bad}`);
      assigneeId = newPerson.id;
    }
  }

  const changes: string[] = [];
  if (title !== task.title) changes.push("title");
  if ((details ?? null) !== (task.details ?? null)) changes.push("details");
  if ((dueDate?.getTime() ?? null) !== (task.dueDate?.getTime() ?? null)) changes.push("due date");
  const moved = assigneeId !== task.assigneeId;
  if (!changes.length && !moved) return refresh();

  await db.task.update({ where: { id }, data: { title, details, dueDate, assigneeId } });
  if (changes.length) await log(id, viewer, `edited the ${changes.join(", ")}`);
  if (moved) await log(id, viewer, newPerson ? `gave it to ${newPerson.name || newPerson.email}` : "made it an open task");
  const by = actorOf(viewer).byName;
  if (moved) {
    await notify([task.assigneeId], { kind: "task", title: `No longer yours: ${title}`, body: `${by} moved this task`, href: "/tasks" }, viewer);
    if (newPerson) await notify([newPerson.id], { kind: "task", title: `New task: ${title}`, body: `From ${by}${dueDate ? ` · due ${fmtDate(dueDate)}` : ""}`, href: "/tasks" }, viewer);
    else await notify("pickers", { kind: "task", title: `Open task: ${title}`, body: `From ${by} · anyone can pick it up`, href: "/tasks" }, viewer);
  } else await notify([task.assigneeId], { kind: "task", title: `Task updated: ${title}`, body: `${by} changed the ${changes.join(", ")}`, href: "/tasks" }, viewer);
  if (newPerson) await emailAssignee(viewer, newPerson, { title, dueDate, details });
  done("/tasks", "ok=edited");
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
  await notify("managers", { kind: "task", title: `${viewer.name} submitted: ${task.title}`, body: report ?? link, href: "/tasks" }, viewer);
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
    await notify([task.assigneeId], { kind: "task", title: `Approved: ${task.title}`, body: note, href: "/tasks" }, viewer);
    return refresh();
  }
  if (decision === "changes") {
    if (!note) done("/tasks", "error=feedback");
    await db.task.updateMany({ where: { id, status: "SUBMITTED_FOR_REVIEW" }, data: { status: "CHANGES_REQUESTED", reviewNote: note } });
    await log(id, viewer, "changes requested", { note });
    await notify([task.assigneeId], { kind: "task", title: `Changes asked on: ${task.title}`, body: note, href: "/tasks" }, viewer);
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

/** Only the admin deletes tasks (any task, finished or not). */
export async function deleteTask(fd: FormData) {
  await requireAdmin();
  await db.task.deleteMany({ where: { id: str(fd, "id", 50) } });
  refresh();
}
