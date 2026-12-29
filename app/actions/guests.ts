"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { SAR_SUB_TEAMS } from "@/lib/sar";
import { isUsername, oneOf, passwordProblem, str } from "@/lib/validate";

/*
 * SAR guests: the leaders of the other sub-teams. The admin makes each one a username and password,
 * and that login opens the SAR section only (see requireSarViewer in lib/auth.ts). Admin only.
 * Setting a new password or turning a guest off signs them out everywhere (sessionVersion goes up).
 */

const TEAMS = SAR_SUB_TEAMS.map((t) => t.name);

const back = (params: Record<string, string>): never =>
  redirect(`/members?${new URLSearchParams({ tab: "people", ...params }).toString()}#sar-guests`);

const rawPassword = (fd: FormData) => {
  const v = fd.get("password");
  return typeof v === "string" ? v : "";
};

export async function createGuest(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name", 80);
  const team = str(fd, "subTeam", 60);
  const username = str(fd, "username", 60).toLowerCase();
  const password = rawPassword(fd);
  // Everything but the password goes back into the form when something is off.
  const fail = (guestError: string): never => back({ guestError, gName: name, gTeam: team, gUser: username });

  if (!name) return fail("name");
  const subTeam = oneOf(team, TEAMS);
  if (!subTeam) return fail("team");
  if (!isUsername(username)) return fail("username");
  const bad = passwordProblem(password, password);
  if (bad) return fail(bad);
  if (await db.sarGuest.findUnique({ where: { username } })) return fail("taken");

  const passwordHash = await bcrypt.hash(password, 12);
  const created = await db.sarGuest.create({ data: { name, subTeam, username, passwordHash } }).catch((e: unknown) => {
    // Two clicks at once: the database's unique username has the last word.
    if ((e as { code?: string }).code === "P2002") return null;
    throw e;
  });
  if (!created) return fail("taken");
  revalidatePath("/members");
  back({ guestOk: "added" });
}

export async function resetGuestPassword(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id", 60);
  const password = rawPassword(fd);
  const bad = passwordProblem(password, password);
  if (bad) return back({ guestError: bad });
  const passwordHash = await bcrypt.hash(password, 12);
  const { count } = await db.sarGuest.updateMany({ where: { id }, data: { passwordHash, sessionVersion: { increment: 1 } } });
  if (!count) return back({ guestError: "gone" });
  revalidatePath("/members");
  back({ guestOk: "password" });
}

export async function setGuestOn(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id", 60);
  const active = fd.get("on") === "1";
  const { count } = await db.sarGuest.updateMany({ where: { id }, data: { active, ...(active ? {} : { sessionVersion: { increment: 1 } }) } });
  if (!count) return back({ guestError: "gone" });
  revalidatePath("/members");
}
