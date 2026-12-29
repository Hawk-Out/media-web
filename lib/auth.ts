import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { MemberTag, SarGuest, User } from "@prisma/client";
import { db } from "./db";
import { SESSION_COOKIE, SESSION_DAYS, signSession, verifySession } from "./session";

/**
 * Who is looking at the page.
 * - superadmin: the one separate Admin account. Its username and password hash come from the
 *   environment (ADMIN_USERNAME, ADMIN_PASSWORD_HASH). Whoever knows that password signs in as
 *   "Admin"; the site can't tell which person it was.
 * - user: a team member whose team role (Team lead, Member, Intern) the admin picked.
 * - guest: the leader of another sub-team (SarGuest). SAR section only: requireViewer sends them
 *   back to /sar, so every page and action is closed to them unless it asks for requireSarViewer.
 * Permissions are worked out again on every request, so a role change applies straight away.
 */
export type Role = MemberTag | "ADMIN";

export type Perms = {
  /** Admin account only: approve or reject sign-ups, set any role, disable accounts, delete
   *  records. */
  admin: boolean;
  /** Team lead or admin: events, giving tasks, reviewing work, attendance, gear requests,
   *  purchase status, reading and resolving complaints, promoting one step (Intern → Associate member → Member). */
  manage: boolean;
  /** Post and edit tests and shoots: team leads, members and the admin (not associate members or interns). */
  postEvents: boolean;
  /** Give tasks and edit them: team leads, members and the admin. Leads and members give them to
   *  members, associate members and interns (not to team leads, not to themselves); the admin to anyone.
   *  Reviewing work stays with team leads and the admin; only the admin deletes tasks. */
  giveTasks: boolean;
  /** Give ratings: team leads only. Not members, interns or the admin account. */
  rate: boolean;
  /** Add, edit and delete inventory items (not associate members or interns). */
  editInventory: boolean;
  /** Ask for gear: everyone approved. */
  requestGear: boolean;
  /** See and pick up open tasks (not associate members or interns). */
  pickUpTasks: boolean;
  /** See everyone's attendance and ratings (team leads and admin; others see their own). */
  seeTeam: boolean;
  /** Read and resolve complaints (team leads and admin). */
  readComplaints: boolean;
  /** Download the full Excel workbook. */
  exportAll: boolean;
  /** Download the gear part of the workbook (inventory and gear requests). */
  exportGear: boolean;
};

/** Someone from the media team: everyone except SAR guests. */
export type TeamViewer =
  | { kind: "superadmin"; name: string; role: "ADMIN"; perms: Perms; user: null }
  | { kind: "user"; name: string; role: MemberTag; perms: Perms; user: User };

export type GuestViewer = { kind: "guest"; name: string; role: "GUEST"; perms: Perms; user: null; guest: SarGuest };

export type Viewer = TeamViewer | GuestViewer;

export function permsFor(role: Role): Perms {
  const admin = role === "ADMIN";
  const lead = role === "TEAM_LEAD";
  const member = role === "MEMBER";
  const manage = admin || lead;
  return {
    admin,
    manage,
    rate: lead,
    postEvents: manage || member,
    giveTasks: manage || member,
    editInventory: manage || member,
    requestGear: true,
    pickUpTasks: lead || member,
    seeTeam: manage,
    readComplaints: manage,
    exportAll: manage,
    exportGear: manage || member,
  };
}

const NO_PERMS: Perms = Object.fromEntries(Object.keys(permsFor("INTERN")).map((k) => [k, false])) as Perms;

/** The name written into history records ("Admin" for the shared admin account). */
export function actorOf(v: Viewer) {
  return { byName: v.kind === "superadmin" ? "Admin" : v.name, byRole: v.role };
}

/** What a guest's session cookie holds. The version makes old sign-ins stop working after a reset. */
export const guestSubject = (g: Pick<SarGuest, "id" | "sessionVersion">) => `guest:${g.id}:${g.sessionVersion}`;

export async function getViewer(): Promise<Viewer | null> {
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  if (session.admin && session.sub === "superadmin") {
    return { kind: "superadmin", name: "Admin", role: "ADMIN", perms: permsFor("ADMIN"), user: null };
  }
  if (session.sub.startsWith("guest:")) {
    const guest = await db.sarGuest.findUnique({ where: { id: session.sub.split(":")[1] } });
    if (!guest || !guest.active || guestSubject(guest) !== session.sub) return null;
    // The sub-team is part of the name, so the SAR timeline shows where an update came from.
    return { kind: "guest", name: `${guest.name} (${guest.subTeam})`, role: "GUEST", perms: NO_PERMS, user: null, guest };
  }
  const user = await db.user.findUnique({ where: { id: session.sub } });
  if (!user) return null;
  return {
    kind: "user",
    name: user.name || user.email,
    role: user.tag,
    // Until the admin approves the account (and while it is disabled), no team powers at all.
    perms: user.status === "APPROVED" ? permsFor(user.tag) : NO_PERMS,
    user,
  };
}

/** For pages and actions that need an approved member or an admin. SAR guests go back to /sar. */
export async function requireViewer(): Promise<TeamViewer> {
  const v = await requireSarViewer();
  if (v.kind === "guest") redirect("/sar");
  return v;
}

/** For the SAR section only: approved members, the admin and SAR guests. */
export async function requireSarViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (v.kind === "user" && v.user.status !== "APPROVED") redirect("/pending");
  return v;
}

/** For pages and actions that need one permission. Everyone else goes back to the dashboard. */
export async function requirePerm(perm: keyof Perms): Promise<TeamViewer> {
  const v = await requireViewer();
  if (!v.perms[perm]) redirect("/");
  return v;
}

/** Admin-account-only pages and actions. */
export async function requireAdmin(): Promise<TeamViewer> {
  return requirePerm("admin");
}

/** Team lead or admin. */
export async function requireManager(): Promise<TeamViewer> {
  return requirePerm("manage");
}

export async function startSession(sub: string, admin = false) {
  const token = await signSession({ sub, admin });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
