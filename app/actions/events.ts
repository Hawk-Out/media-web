"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { AttendanceStatus, EventType } from "@prisma/client";
import { db } from "@/lib/db";
import { actorOf, requireAdmin, requireManager, requirePerm } from "@/lib/auth";
import { pushEvent, removeEvent } from "@/lib/gcal";
import { sendMail } from "@/lib/mail";
import { notify } from "@/lib/notify";
import { env } from "@/lib/env";
import { EVENT_KINDS, eventKind, eventTypeLabel } from "@/lib/labels";
import { fmtDateTime, parseLocalDateTime } from "@/lib/dates";
import { oneOf, optStr, str } from "@/lib/validate";

const TYPE_VALUES = EVENT_KINDS.map((t) => t.value); // TEST or SHOOT

export async function saveEvent(fd: FormData) {
  const viewer = await requirePerm("postEvents");
  const id = optStr(fd, "id", 50);
  const title = str(fd, "title", 150);
  let type = oneOf<EventType>(str(fd, "type"), TYPE_VALUES);
  const startsAt = parseLocalDateTime(str(fd, "startsAt"));
  const endsAt = parseLocalDateTime(str(fd, "endsAt"));
  const location = optStr(fd, "location", 200);
  const instructions = optStr(fd, "instructions", 5000);
  const tell = fd.get("notify") === "on";

  const errorBase = id ? `/events/${id}/edit` : "/events/new";
  if (!title || !type || !startsAt) redirect(`${errorBase}?error=missing`);
  if (endsAt && endsAt <= startsAt) redirect(`${errorBase}?error=end`);

  // Editing an older event saved with a specific type (e.g. "Reels shoot"): keep that type
  // as long as it is still the same kind, so nothing is lost.
  if (id && type) {
    const before = await db.event.findUnique({ where: { id }, select: { type: true } });
    if (before && eventKind(before.type) === eventKind(type)) type = before.type;
  }

  const data = { title, type: type!, startsAt, endsAt, location, instructions };
  let event = id
    ? await db.event.update({ where: { id }, data })
    : await db.event.create({ data: { ...data, createdBy: viewer.name } });

  const googleId = await pushEvent(event);
  if (googleId && googleId !== event.googleEventId) {
    event = await db.event.update({ where: { id: event.id }, data: { googleEventId: googleId } });
  }

  if (tell) {
    const members = await db.user.findMany({ where: { status: "APPROVED" }, select: { email: true } });
    const verb = id ? "Updated" : "New";
    await notify("everyone", {
      kind: "event",
      title: `${verb} ${eventTypeLabel(event.type).toLowerCase()}: ${event.title}`,
      body: [fmtDateTime(event.startsAt), event.location].filter(Boolean).join(" · "),
      href: `/events/${event.id}`,
    }, viewer);
    await sendMail({
      to: members.map((m) => m.email),
      bcc: true,
      subject: `${verb} ${eventTypeLabel(event.type).toLowerCase()}: ${event.title} on ${fmtDateTime(event.startsAt)}`,
      text: [
        `${verb}: ${event.title} (${eventTypeLabel(event.type)})`,
        `When: ${fmtDateTime(event.startsAt)}${event.endsAt ? ` to ${fmtDateTime(event.endsAt)}` : ""}`,
        event.location ? `Where: ${event.location}` : "",
        event.instructions ? `\nInstructions:\n${event.instructions}` : "",
        `\nDetails: ${env.appUrl}/events/${event.id}`,
      ].filter(Boolean).join("\n"),
    }).catch((e) => console.error("Event email failed:", e));
  }

  revalidatePath("/");
  revalidatePath("/events");
  redirect(`/events/${event.id}`);
}

export async function deleteEvent(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id", 50);
  const event = await db.event.findUnique({ where: { id } });
  if (!event) redirect("/events");
  await removeEvent(event.googleEventId);
  await db.event.delete({ where: { id } });
  revalidatePath("/");
  redirect("/events");
}

/** Team lead or admin: mark who came. Someone no longer marked Present or Late loses their rating for this event. */
export async function saveAttendance(fd: FormData) {
  await requireManager();
  const eventId = str(fd, "eventId", 50);
  const event = await db.event.findUnique({ where: { id: eventId } });
  if (!event) redirect("/events");
  const users = await db.user.findMany({ where: { status: "APPROVED" }, select: { id: true } });
  for (const { id: userId } of users) {
    const status = oneOf<AttendanceStatus>(str(fd, `att_${userId}`), ["PRESENT", "LATE", "ABSENT", "EXCUSED"]);
    const key = { eventId_userId: { eventId, userId } };
    if (!status) await db.attendance.deleteMany({ where: { eventId, userId } });
    else await db.attendance.upsert({ where: key, update: { status }, create: { eventId, userId, status } });
    if (status !== "PRESENT" && status !== "LATE") await db.rating.deleteMany({ where: { eventId, userId } });
  }
  revalidatePath(`/events/${eventId}`);
  revalidatePath("/members");
}

/**
 * Team leads score members, associate members and interns
 * who came (Present or Late). Nobody rates themselves, and team leads are never rated.
 * The admin account doesn't rate unless it's given that power some other way.
 */
export async function saveRatings(fd: FormData) {
  const viewer = await requirePerm("rate");
  const eventId = str(fd, "eventId", 50);
  const event = await db.event.findUnique({ where: { id: eventId }, include: { attendance: true, ratings: true } });
  if (!event) redirect("/events");
  const came = new Set(event.attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").map((a) => a.userId));
  const me = viewer.kind === "user" ? viewer.user.id : null;
  const targets = await db.user.findMany({ where: { status: "APPROVED", tag: { in: ["MEMBER", "ASSOCIATE_MEMBER", "INTERN"] } }, select: { id: true } });
  const before = new Map(event.ratings.map((r) => [r.userId, r]));
  const rated: string[] = []; // new or changed: only these people hear about it
  const { byName } = actorOf(viewer);
  for (const { id: userId } of targets) {
    if (userId === me || !came.has(userId) || !fd.has(`score_${userId}`)) continue;
    const scoreRaw = Number(str(fd, `score_${userId}`));
    const note = optStr(fd, `note_${userId}`, 1000);
    const key = { eventId_userId: { eventId, userId } };
    if (Number.isInteger(scoreRaw) && scoreRaw >= 1 && scoreRaw <= 5) {
      await db.rating.upsert({ where: key, update: { score: scoreRaw, note, ratedBy: byName }, create: { eventId, userId, score: scoreRaw, note, ratedBy: byName } });
      const old = before.get(userId);
      if (!old || old.score !== scoreRaw || old.note !== note) rated.push(userId);
    } else {
      await db.rating.deleteMany({ where: { eventId, userId } });
    }
  }
  await notify(rated, { kind: "rating", title: `You were rated for ${event.title}`, href: `/events/${eventId}` }, viewer);
  revalidatePath(`/events/${eventId}`);
  revalidatePath("/members");
}
