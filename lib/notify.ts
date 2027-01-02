import "server-only";
import { db } from "./db";
import type { Viewer } from "./auth";

/*
 * In-app notifications: the bell in the top bar (components/NotificationBell.tsx).
 * Each row belongs to one reader: a user id, or "admin" for the shared admin account.
 * SAR guests have no bell.
 *
 * Complaints never create a notification, on purpose: they are anonymous and only their day is
 * saved, and a notification would store the exact time. The dock badge counts open ones instead.
 *
 * Nothing in here may break the action that called it: errors are logged and swallowed, and if the
 * Notification table doesn't exist yet (`npx prisma db push` not run) the bell is simply empty.
 */

export type NoteKind = "task" | "event" | "gear" | "people" | "sar" | "rating";
export type Note = { id: string; kind: string; title: string; body: string | null; href: string; read: boolean; createdAt: string };
export type Inbox = { unread: number; items: Note[] };

const ADMIN = "admin";
const KEEP_DAYS = 60;
const SHOW = 30;

/** Who a viewer is as a reader. Null = no bell (SAR guests, people not approved yet). */
export function readerKey(v: Viewer): string | null {
  if (v.kind === "superadmin") return ADMIN;
  if (v.kind === "user" && v.user.status === "APPROVED") return v.user.id;
  return null;
}

/** admin: the admin account. managers: team leads + admin. everyone: all approved people + admin.
 *  pickers: people who can pick up open tasks. Or a list of user ids. */
type Audience = "admin" | "managers" | "everyone" | "pickers" | (string | null | undefined)[];

async function readers(to: Audience): Promise<string[]> {
  if (Array.isArray(to)) return to.filter((x): x is string => !!x);
  if (to === "admin") return [ADMIN];
  const users = await db.user.findMany({
    where: {
      status: "APPROVED",
      ...(to === "managers" ? { tag: "TEAM_LEAD" as const } : to === "pickers" ? { tag: { in: ["TEAM_LEAD" as const, "MEMBER" as const] } } : {}),
    },
    select: { id: true },
  });
  const ids = users.map((u) => u.id);
  return to === "pickers" ? ids : [...ids, ADMIN];
}

let warned = false;
function problem(e: unknown) {
  if (warned) return;
  warned = true;
  console.error("Notifications are off (run `npx prisma db push` if the Notification table is missing):", e);
}

/** Sends one notification to each reader. `by` is the person who did it: they don't get their own. */
export async function notify(to: Audience, note: { kind: NoteKind; title: string; body?: string | null; href: string }, by?: Viewer) {
  try {
    const skip = by ? readerKey(by) : null;
    const list = [...new Set(await readers(to))].filter((r) => r !== skip);
    if (!list.length) return;
    const body = note.body?.trim().slice(0, 200) || null;
    await db.notification.createMany({
      data: list.map((recipient) => ({ recipient, kind: note.kind, title: note.title.slice(0, 200), body, href: note.href })),
    });
    await db.notification.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_DAYS * 86_400_000) } } });
  } catch (e) {
    problem(e);
  }
}

/** The latest notifications and how many are unread. */
export async function inbox(v: Viewer): Promise<Inbox> {
  const recipient = readerKey(v);
  if (!recipient) return { unread: 0, items: [] };
  try {
    const [unread, rows] = await Promise.all([
      db.notification.count({ where: { recipient, readAt: null } }),
      db.notification.findMany({ where: { recipient }, orderBy: { createdAt: "desc" }, take: SHOW }),
    ]);
    return {
      unread,
      items: rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, href: r.href, read: !!r.readAt, createdAt: r.createdAt.toISOString() })),
    };
  } catch (e) {
    problem(e);
    return { unread: 0, items: [] };
  }
}

/** Marks one notification read, or everything up to a moment (so one that arrives meanwhile stays unread). */
export async function markRead(v: Viewer, what: { id: string } | { upTo: Date }) {
  const recipient = readerKey(v);
  if (!recipient) return;
  try {
    await db.notification.updateMany({
      where: { recipient, readAt: null, ...("id" in what ? { id: what.id } : { createdAt: { lte: what.upTo } }) },
      data: { readAt: new Date() },
    });
  } catch (e) {
    problem(e);
  }
}
