"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { MemberTag } from "@prisma/client";
import { db } from "@/lib/db";
import { actorOf, requireAdmin, requireManager } from "@/lib/auth";
import { sendMail } from "@/lib/mail";
import { notify } from "@/lib/notify";
import { env } from "@/lib/env";
import { oneOf, str } from "@/lib/validate";
import { NEXT_TAG, roleLabel } from "@/lib/labels";

/*
 * Who may change what:
 * - Admin: approve or reject sign-ups (and pick the role), change anyone's role, turn accounts off and on.
 * - Team lead: promote an Intern to Member. Nothing else here.
 * Every role change is written to RoleChange with who did it and when.
 */

const TAGS = ["TEAM_LEAD", "MEMBER", "ASSOCIATE_MEMBER", "INTERN"] as const;
// A problem goes back to the page with a message. A change that worked just refreshes the page in
// place (no redirect), so the screen stays where it was.
const back: (q: string) => never = (q) => redirect(`/members?tab=people&${q}`);
const saved = () => {
  revalidatePath("/members");
  revalidatePath("/");
};

async function logRole(userId: string, fromTag: MemberTag | null, toTag: MemberTag, actor: { byName: string; byRole: string }) {
  await db.roleChange.create({ data: { userId, fromTag, toTag, byName: actor.byName, byRole: actor.byRole } });
}

const tellRole = (userId: string, tag: MemberTag, byName: string) =>
  notify([userId], { kind: "people", title: `Your role is now ${roleLabel(tag)}`, body: `Changed by ${byName}`, href: "/profile" });

export async function approveUser(fd: FormData) {
  const actor = actorOf(await requireAdmin());
  const id = str(fd, "id", 50);
  const tag = oneOf<MemberTag>(str(fd, "tag"), TAGS);
  if (!id || !tag) back("error=role");
  const user = await db.user.findUnique({ where: { id } });
  if (!user || user.status !== "PENDING") back("error=gone");
  if (!user.emailVerifiedAt) back("error=unverified");
  await db.user.update({ where: { id }, data: { status: "APPROVED", tag } });
  await logRole(id, null, tag, actor);
  await notify([id], { kind: "people", title: `You're in! Your role is ${roleLabel(tag)}`, body: "Set up your profile so the team knows what you do.", href: "/profile" });
  await sendMail({
    to: user.email,
    subject: `You're approved as ${roleLabel(tag)}`,
    text: [
      `Hi ${user.name?.split(" ")[0] || "there"},`,
      ``,
      `Good news: the admin approved your ${env.appName} account. Your role is ${roleLabel(tag)}.`,
      ``,
      `What to do next:`,
      `1. Sign in: ${env.appUrl}/login`,
      `   Use your email (${user.email}) and the password you chose when you signed up.`,
      `   Forgot it? Click "Forgot your password?" on the sign-in page and we'll email you a code.`,
      `2. Set up your profile: ${env.appUrl}/profile`,
      `   Add a picture, your media skills, a short bio and your links, so the team knows what you do.`,
      `3. Have a look at the calendar for the next tests and shoots, and at your tasks.`,
      ``,
      `Welcome to the team!`,
    ].join("\n"),
  }).catch((e) => console.error("Approval email failed:", e));
  saved();
}

export async function rejectUser(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id", 50);
  const user = id ? await db.user.findUnique({ where: { id } }) : null;
  if (!user || user.status !== "PENDING") back("error=gone");
  await db.user.update({ where: { id }, data: { status: "REJECTED" } });
  saved();
}

/** Turn an account off (no access at all) or back on. */
export async function setAccountOn(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id", 50);
  const on = fd.get("on") === "1";
  const user = id ? await db.user.findUnique({ where: { id } }) : null;
  if (!user) back("error=gone");
  if (on && user.status !== "DISABLED" && user.status !== "REJECTED") return;
  if (!on && user.status !== "APPROVED") return;
  // Turning a rejected request back on sends it to the queue again for a fresh decision.
  await db.user.update({ where: { id }, data: { status: on ? (user.status === "REJECTED" ? "PENDING" : "APPROVED") : "DISABLED" } });
  saved();
}

/** Admin only: set anyone's role, including making (or unmaking) a Team lead. */
export async function setRole(fd: FormData) {
  const actor = actorOf(await requireAdmin());
  const id = str(fd, "id", 50);
  const tag = oneOf<MemberTag>(str(fd, "tag"), TAGS);
  const user = id ? await db.user.findUnique({ where: { id } }) : null;
  if (!user || !tag) back("error=gone");
  if (user.status !== "APPROVED") back("error=notapproved");
  if (user.tag === tag) return;
  await db.user.update({ where: { id }, data: { tag } });
  await logRole(id, user.tag, tag, actor);
  await tellRole(id, tag, actor.byName);
  saved();
}

/** Team lead or admin: one step up (Intern → Associate member → Member). */
export async function promoteOneStep(fd: FormData) {
  const actor = actorOf(await requireManager());
  const id = str(fd, "id", 50);
  const user = id ? await db.user.findUnique({ where: { id } }) : null;
  const next = user ? NEXT_TAG[user.tag] : undefined;
  if (!user || user.status !== "APPROVED" || !next) back("error=notpromotable");
  // Only move from the role the button was shown for, so a double click can't skip a step.
  const { count } = await db.user.updateMany({ where: { id, tag: user.tag, status: "APPROVED" }, data: { tag: next } });
  if (count === 0) back("error=notpromotable");
  await logRole(id, user.tag, next, actor);
  await tellRole(id, next, actor.byName);
  saved();
}

/** Admin only: fix someone's name. */
export async function renameUser(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id", 50);
  const name = str(fd, "name", 80);
  if (id && name) await db.user.update({ where: { id }, data: { name } });
  saved();
}
