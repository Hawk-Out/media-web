"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { actorOf, requireAdmin, requirePerm, requireViewer } from "@/lib/auth";
import { localDayKey } from "@/lib/dates";
import { COMPLAINT_CATEGORIES } from "@/lib/labels";
import { oneOf, optStr, str } from "@/lib/validate";

/*
 * Complaints.
 * - Truly anonymous. Every approved person can send one, but nothing that points to them is saved
 *   or logged: no user id, name, email, IP address or exact time, only the day. Nobody, the admin
 *   included, can find out who sent it. Signing in is still needed so outsiders can't spam the form.
 * - There's no per-person limit on how many can be sent, because counting per person would need
 *   to know who sent them.
 * - Team leads and the admin read, resolve and reopen. That writes a ComplaintEvent with the
 *   handler's name (who resolved it), never the sender's.
 */
export async function sendComplaint(fd: FormData) {
  const viewer = await requireViewer();
  // The admin receives complaints; they don't send them.
  if (viewer.perms.admin) redirect("/complaints");
  const category = oneOf(str(fd, "category"), COMPLAINT_CATEGORIES) ?? "Other";
  const body = str(fd, "body", 5000);
  if (body.length < 5) redirect("/complaints?error=short");
  await db.complaint.create({
    data: {
      category,
      body,
      createdOn: new Date(`${localDayKey(new Date())}T00:00:00Z`),
    },
  });
  redirect("/complaints?sent=1");
}

/** Team lead or admin: resolve or reopen, with a short note about what was done. */
export async function setComplaintResolved(fd: FormData) {
  const viewer = await requirePerm("readComplaints");
  const id = str(fd, "id", 50);
  const resolved = fd.get("resolved") === "true";
  const note = optStr(fd, "note", 2000);
  const { count } = await db.complaint.updateMany({ where: { id, resolved: !resolved }, data: { resolved } });
  if (count) await db.complaintEvent.create({ data: { complaintId: id, action: resolved ? "resolved" : "reopened", note, ...actorOf(viewer) } });
  revalidatePath("/complaints");
  revalidatePath("/");
}

export async function deleteComplaint(fd: FormData) {
  await requireAdmin();
  await db.complaint.deleteMany({ where: { id: str(fd, "id", 50) } });
  revalidatePath("/complaints");
}
