"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireManager, requireSarViewer, type Viewer } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { parseLocalDateTime } from "@/lib/dates";
import { oneOf, optStr, str } from "@/lib/validate";
import { SAR_STATUSES, footageKind, sarStatusLabel } from "@/lib/sar";

/*
 * SAR shoot tracker. Everyone who's approved (team leads, members, interns and the admin) can add
 * and edit rows, because the whole crew keeps it up to date. So can SAR guests, the leaders of the
 * other sub-teams. Only team leads and the admin delete.
 */

const STATUSES = SAR_STATUSES.map((s) => s.value);

const refresh = () => {
  revalidatePath("/sar");
  revalidatePath("/");
};

/** Reads the form; sends the person back to the form with a message if something is off. */
function read(fd: FormData, back: string) {
  const fail = (code: string): never => redirect(`${back}${back.includes("?") ? "&" : "?"}error=${code}#sar-form`);
  const date = parseLocalDateTime(str(fd, "date", 20));
  if (!date) fail("date");
  const subTeam = str(fd, "subTeam", 60);
  if (!subTeam) fail("team"); // usually one of TEAMS; an older row keeps a renamed sub-team
  const topic = str(fd, "topic", 200);
  if (!topic) fail("topic");
  const status = oneOf(str(fd, "status", 20), STATUSES) ?? "PLANNED";
  const footage = optStr(fd, "footage", 500);
  if (footage && footageKind(footage) === "link") {
    try {
      const u = new URL(footage);
      if (u.protocol !== "https:" && u.protocol !== "http:") fail("link");
    } catch {
      fail("link");
    }
  }
  return {
    date: date!,
    subTeam,
    topic,
    place: optStr(fd, "place", 120),
    crew: optStr(fd, "crew", 300),
    status,
    footage,
    notes: optStr(fd, "notes", 2000),
  };
}

/** One step on the shoot's timeline (the progress shown on the SAR page and the report). */
async function logStep(shootId: string, kind: "added" | "status" | "note" | "edited", byName: string, status: string, fromStatus: string | null = null, note: string | null = null) {
  await db.sarUpdate.create({ data: { shootId, kind, status, fromStatus, note, byName } });
}

/** Where to land after saving: done shoots have their report, the rest open in the list. */
const landing = (id: string, status: string) => (status === "DONE" ? `/sar/${id}?saved=1` : `/sar?saved=1&open=${id}#sar-${id}`);

/** Team leads and the admin hear about new shoots and status changes. */
const tell = (viewer: Viewer, row: { id: string; topic: string; subTeam: string }, status: string, isNew: boolean, note: string | null = null) =>
  notify("managers", {
    kind: "sar",
    title: isNew ? `New SAR shoot: ${row.topic}` : `SAR ${sarStatusLabel(status).toLowerCase()}: ${row.topic}`,
    body: [`${row.subTeam}, by ${viewer.name}`, note].filter(Boolean).join(" · "),
    href: status === "DONE" ? `/sar/${row.id}` : `/sar?open=${row.id}#sar-${row.id}`,
  }, viewer);

export async function addSarShoot(fd: FormData) {
  const viewer = await requireSarViewer();
  const data = read(fd, "/sar?add=1");
  const row = await db.sarShoot.create({ data: { ...data, createdByName: viewer.name } });
  await logStep(row.id, "added", viewer.name, row.status);
  await tell(viewer, row, row.status, true);
  refresh();
  redirect(landing(row.id, row.status));
}

export async function updateSarShoot(fd: FormData) {
  const viewer = await requireSarViewer();
  const id = str(fd, "id", 60);
  const row = id ? await db.sarShoot.findUnique({ where: { id } }) : null;
  if (!row) redirect("/sar?error=gone");
  const data = read(fd, `/sar?edit=${encodeURIComponent(id)}`);
  await db.sarShoot.update({ where: { id }, data: { ...data, updatedByName: viewer.name } });
  const statusChanged = data.status !== row.status;
  await logStep(id, statusChanged ? "status" : "edited", viewer.name, data.status, statusChanged ? row.status : null, statusChanged ? "Changed while editing the details." : null);
  if (statusChanged) await tell(viewer, { id, topic: data.topic, subTeam: data.subTeam }, data.status, false);
  refresh();
  revalidatePath(`/sar/${id}`);
  redirect(landing(id, data.status));
}

/** Progress update from the list, in place (no jump): a new status and/or a short note.
 *  Moving a shoot to Done puts it in the History section, with its report. */
export async function setSarStatus(fd: FormData) {
  const viewer = await requireSarViewer();
  const id = str(fd, "id", 60);
  const status = oneOf(str(fd, "status", 20), STATUSES);
  const note = optStr(fd, "note", 500);
  const row = id ? await db.sarShoot.findUnique({ where: { id } }) : null;
  if (!row || !status) return;
  const changed = status !== row.status;
  if (!changed && !note) return; // nothing new to record
  if (changed) await db.sarShoot.update({ where: { id }, data: { status, updatedByName: viewer.name } });
  await logStep(id, changed ? "status" : "note", viewer.name, status, changed ? row.status : null, note);
  if (changed) await tell(viewer, row, status, false, note);
  refresh();
  revalidatePath(`/sar/${id}`);
}

/** Team leads and the admin delete any shoot, in progress or done. From its report page the
 *  person goes back to the list, since the page is gone. */
export async function deleteSarShoot(fd: FormData) {
  await requireManager();
  const id = str(fd, "id", 60);
  if (id) await db.sarShoot.deleteMany({ where: { id } });
  refresh();
  if (fd.get("back") === "list") redirect("/sar?deleted=1");
}
