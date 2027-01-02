"use server";

import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { env, adminPasswordHash, emailDomainAllowed } from "@/lib/env";
import { sendMail } from "@/lib/mail";
import { endSession, getViewer, guestSubject, startSession } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { isEmail, passwordProblem, str } from "@/lib/validate";
import { DEMO_ACCOUNTS, DEMO_DOMAIN, DEMO_GUEST_USERNAME, DEMO_PASSWORD, demoMode } from "@/lib/demo";

/*
 * Accounts:
 * 1. Sign up: full name, varsity email, phone, password. A 6-digit code is emailed (SMTP).
 * 2. Entering the code verifies the email; the account is then PENDING.
 * 3. The admin checks who it is, picks the role (Intern, Member or Team lead) and approves.
 * 4. From then on: email + password. A code is only used again to reset a forgotten password.
 * SAR guests (leaders of the other sub-teams) sign in on the same page with a username the admin made.
 * The admin is a separate account (username + password from the environment).
 */

const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const RESEND_SECONDS = 60;

function hashCode(email: string, code: string) {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "").update(`${email}:${code}`).digest("hex");
}

function go(path: string, params: Record<string, string>): never {
  redirect(`${path}?${new URLSearchParams(params).toString()}`);
}

const pw = (fd: FormData, key: string) => (typeof fd.get(key) === "string" ? (fd.get(key) as string) : "");

/** Emails a fresh code. Returns the code in demo mode only, so it can be shown on screen. */
async function sendCode(email: string, purpose: "signup" | "reset"): Promise<string | "wait" | "mailfail"> {
  const recent = await db.loginCode.findFirst({ where: { email }, orderBy: { createdAt: "desc" } });
  if (recent && Date.now() - recent.createdAt.getTime() < RESEND_SECONDS * 1000) return "wait";
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.loginCode.deleteMany({ where: { email } });
  await db.loginCode.create({
    data: { email, codeHash: hashCode(email, code), expiresAt: new Date(Date.now() + CODE_MINUTES * 60 * 1000) },
  });
  try {
    await sendMail({
      to: email,
      subject: purpose === "signup" ? `Your sign-up code: ${code}` : `Your password reset code: ${code}`,
      text: purpose === "signup"
        ? `Your ${env.appName} sign-up code is ${code}.\n\nIt works for ${CODE_MINUTES} minutes. If you didn't sign up, you can ignore this email.`
        : `Your ${env.appName} password reset code is ${code}.\n\nIt works for ${CODE_MINUTES} minutes. If you didn't ask for it, you can ignore this email.`,
    });
  } catch (e) {
    console.error("Code email failed:", e);
    await db.loginCode.deleteMany({ where: { email } }); // so they can try again straight away
    return "mailfail";
  }
  return code;
}

/** Someone verified their email: the admin can approve them now. */
const tellAdmin = (user: { name: string | null; email: string }) =>
  notify("admin", { kind: "people", title: `${user.name || user.email} is waiting for approval`, body: user.email, href: "/members?tab=people" });

/** Checks a code. Returns null when it's right, or the error key. */
async function checkCode(email: string, code: string): Promise<string | null> {
  const row = await db.loginCode.findFirst({ where: { email }, orderBy: { createdAt: "desc" } });
  if (!row || row.expiresAt < new Date()) return "expired";
  if (row.attempts >= MAX_ATTEMPTS) return "attempts";
  const a = Buffer.from(hashCode(email, code));
  const b = Buffer.from(row.codeHash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await db.loginCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    return "badcode";
  }
  await db.loginCode.deleteMany({ where: { email } });
  return null;
}

// ---------- Sign up ----------

export async function signUp(fd: FormData) {
  const name = str(fd, "name", 80);
  const email = str(fd, "email", 200).toLowerCase();
  const phone = str(fd, "phone", 30);
  const password = pw(fd, "password");
  const confirmation = pw(fd, "confirmation");
  const keep = { name, email, phone };
  if (!name) go("/signup", { ...keep, error: "name" });
  if (!isEmail(email)) go("/signup", { ...keep, error: "email" });
  if (!emailDomainAllowed(email, demoMode() ? [DEMO_DOMAIN] : [])) go("/signup", { ...keep, error: "domain" });
  if (!/^[+\d][\d\s()-]{5,}$/.test(phone)) go("/signup", { ...keep, error: "phone" });
  const bad = passwordProblem(password, confirmation);
  if (bad) go("/signup", { ...keep, error: bad });

  const existing = await db.user.findUnique({ where: { email } });
  // An email that's already verified belongs to someone: send them to sign in instead.
  if (existing && (existing.emailVerifiedAt || existing.status !== "PENDING")) go("/login", { email, error: "exists" });

  const passwordHash = await bcrypt.hash(password, 12);
  if (existing) await db.user.update({ where: { id: existing.id }, data: { name, phone, passwordHash } });
  else await db.user.create({ data: { email, name, phone, passwordHash, status: "PENDING" } });

  const sent = await sendCode(email, "signup");
  if (sent === "wait") go("/signup", { step: "code", email, error: "wait" });
  if (sent === "mailfail") go("/signup", { step: "code", email, error: "mailfail" });
  go("/signup", { step: "code", email, ...(demoMode() ? { demoCode: sent } : {}) });
}

export async function resendSignupCode(fd: FormData) {
  const email = str(fd, "email", 200).toLowerCase();
  const user = await db.user.findUnique({ where: { email } });
  if (!user || user.emailVerifiedAt || user.status !== "PENDING") go("/login", { email });
  const sent = await sendCode(email, "signup");
  if (sent === "wait") go("/signup", { step: "code", email, error: "wait" });
  if (sent === "mailfail") go("/signup", { step: "code", email, error: "mailfail" });
  go("/signup", { step: "code", email, sent: "1", ...(demoMode() ? { demoCode: sent } : {}) });
}

export async function verifySignup(fd: FormData) {
  const email = str(fd, "email", 200).toLowerCase();
  const code = str(fd, "code", 10).replace(/\s/g, "");
  const user = await db.user.findUnique({ where: { email } });
  if (!user) go("/signup", { error: "expired" });
  const bad = await checkCode(email, code);
  if (bad) go("/signup", { step: "code", email, error: bad });
  await db.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
  if (!user.emailVerifiedAt && user.status === "PENDING") await tellAdmin(user);
  await startSession(user.id);
  redirect("/pending");
}

// ---------- Sign in ----------

/** SAR guests: username + password, straight to the SAR section. */
async function guestLogin(username: string, password: string): Promise<never> {
  const guest = await db.sarGuest.findUnique({ where: { username } });
  if (!guest || !(await bcrypt.compare(password, guest.passwordHash))) {
    await new Promise((resolve) => setTimeout(resolve, 1000)); // slow down guessing
    go("/login", { email: username, error: "credentials" });
  }
  if (!guest.active) go("/login", { error: "disabled" });
  await startSession(guestSubject(guest));
  redirect("/sar");
}

export async function loginWithPassword(fd: FormData) {
  const email = str(fd, "email", 200).toLowerCase();
  const password = pw(fd, "password");
  if (!email || !password || Buffer.byteLength(password, "utf8") > 72) go("/login", { email, error: "credentials" });
  if (!email.includes("@")) return guestLogin(email, password);
  if (!isEmail(email)) go("/login", { email, error: "credentials" });

  const user = await db.user.findUnique({ where: { email } });
  const valid = user?.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !valid) {
    await new Promise((resolve) => setTimeout(resolve, 1000)); // slow down guessing
    go("/login", { email, error: "credentials" });
  }
  if (user.status === "DISABLED") go("/login", { error: "disabled" });
  if (user.status === "REJECTED") go("/login", { error: "rejected" });
  // Signed up but never entered the code: send a new one.
  if (user.status === "PENDING" && !user.emailVerifiedAt) {
    const sent = await sendCode(email, "signup");
    if (sent === "mailfail") go("/signup", { step: "code", email, error: "mailfail" });
    go("/signup", { step: "code", email, ...(sent !== "wait" && demoMode() ? { demoCode: sent } : {}) });
  }
  await startSession(user.id);
  redirect(user.status === "APPROVED" ? "/" : "/pending");
}

// ---------- Forgot password ----------

export async function requestReset(fd: FormData) {
  const email = str(fd, "email", 200).toLowerCase();
  if (!isEmail(email)) go("/login", { mode: "reset", error: "email" });
  const user = await db.user.findUnique({ where: { email } });
  // Same answer whether or not the email has an account, so nobody can test addresses.
  let demoCode: string | undefined;
  if (user && user.status !== "DISABLED" && user.status !== "REJECTED") {
    const sent = await sendCode(email, "reset");
    if (sent === "wait") go("/login", { mode: "reset", step: "code", email, error: "wait" });
    if (sent === "mailfail") go("/login", { mode: "reset", email, error: "mailfail" });
    if (demoMode()) demoCode = sent;
  }
  go("/login", { mode: "reset", step: "code", email, ...(demoCode ? { demoCode } : {}) });
}

export async function resetPassword(fd: FormData) {
  const email = str(fd, "email", 200).toLowerCase();
  const code = str(fd, "code", 10).replace(/\s/g, "");
  const password = pw(fd, "password");
  const bad = passwordProblem(password, pw(fd, "confirmation"));
  if (bad) go("/login", { mode: "reset", step: "code", email, error: bad });
  const user = await db.user.findUnique({ where: { email } });
  const wrong = user ? await checkCode(email, code) : "badcode";
  if (wrong || !user) go("/login", { mode: "reset", step: "code", email, error: wrong ?? "badcode" });
  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(password, 12), ...(user.emailVerifiedAt ? {} : { emailVerifiedAt: new Date() }) },
  });
  if (!user.emailVerifiedAt && user.status === "PENDING") await tellAdmin(user);
  go("/login", { email, reset: "1" });
}

/** Signed-in people change their own password (in My profile). The current password is needed. */
export async function setPassword(fd: FormData) {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "user") redirect("/login");
  const user = viewer.user;
  if (user.status === "DISABLED" || user.status === "REJECTED") redirect("/login?error=disabled");
  const approved = user.status === "APPROVED";
  const fail = (code: string): never => redirect(approved ? `/profile?pwError=${code}#password` : `/account/password?error=${code}`);
  const password = pw(fd, "password");
  if (user.passwordHash) {
    const current = pw(fd, "currentPassword");
    const ok = current && Buffer.byteLength(current, "utf8") <= 72 ? await bcrypt.compare(current, user.passwordHash) : false;
    if (!ok) {
      await new Promise((r) => setTimeout(r, 1000)); // slow down guessing
      fail("current");
    }
    if (await bcrypt.compare(password, user.passwordHash)) fail("same");
  }
  const bad = passwordProblem(password, pw(fd, "confirmation"));
  if (bad) fail(bad);
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
  redirect(approved ? "/profile?password=1#password" : "/pending");
}

// ---------- The admin account ----------

export async function adminLogin(fd: FormData) {
  const username = str(fd, "username", 100);
  const password = pw(fd, "password");
  // Demo mode: admin / demo1234 works without ADMIN_PASSWORD_HASH.
  if (demoMode() && username === env.adminUsername && password === DEMO_PASSWORD) {
    await startSession("superadmin", true);
    redirect("/");
  }
  const hash = adminPasswordHash();
  if (!hash) redirect("/admin-login?error=notset");
  const ok = username === env.adminUsername && (await bcrypt.compare(password, hash));
  if (!ok) {
    await new Promise((r) => setTimeout(r, 1000)); // slow down guessing
    redirect("/admin-login?error=wrong");
  }
  await startSession("superadmin", true);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/welcome");
}

/** Pending people may fix their name while they wait. */
export async function updateMyName(fd: FormData) {
  const v = await getViewer();
  const name = str(fd, "name", 80);
  if (v?.kind === "user" && name) await db.user.update({ where: { id: v.user.id }, data: { name } });
  redirect(fd.get("back") === "pending" ? "/pending" : "/");
}

/** Demo mode only: one-click sign-in as one of the ready-made accounts (see lib/demo.ts). */
export async function demoLogin(fd: FormData) {
  if (!demoMode()) redirect("/login");
  const account = DEMO_ACCOUNTS.find((a) => a.role === str(fd, "role", 20));
  if (!account) redirect("/login");
  if (account.role === "admin") {
    await startSession("superadmin", true);
    redirect("/");
  }
  if (account.role === "guest") {
    const guest = await db.sarGuest.findUnique({ where: { username: DEMO_GUEST_USERNAME } });
    if (!guest?.active) redirect("/login");
    await startSession(guestSubject(guest));
    redirect("/sar");
  }
  const user = await db.user.findUnique({ where: { email: account.email! } });
  if (!user) redirect("/login");
  await startSession(user.id);
  redirect(user.status === "APPROVED" ? "/" : "/pending");
}
