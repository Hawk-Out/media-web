// Demo mode: the whole site runs on built-in sample data kept in memory, with ready-made
// accounts, so it can be clicked through on a laptop without a database, email or Google setup.
// Turn it on with `npm run demo`, or by adding DEMO_MODE=1 to .env. Nothing is saved: restarting
// the server brings the sample data back. Never turn it on for the real, deployed site.
//
// This file has no imports so the middleware (edge runtime) can use it too.

export function demoMode(): boolean {
  const v = (process.env.DEMO_MODE ?? "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

export const DEMO_PASSWORD = "demo1234";

/** Demo sign-ups may use this domain even when ALLOWED_EMAIL_DOMAINS is set. */
export const DEMO_DOMAIN = "umrt.test";

/** The sample SAR guest (signs in with a username, not an email). */
export const DEMO_GUEST_USERNAME = "arm.lead";

/** The ready-made accounts shown on the sign-in page in demo mode: one per role. */
export const DEMO_ACCOUNTS = [
  { role: "admin", label: "Admin", email: null, note: "The one admin account: approves sign-ups, sets roles, runs everything" },
  { role: "lead", label: "Team lead", email: "lead@umrt.test", note: "Runs tests and shoots, gives and reviews tasks, marks attendance, rates" },
  { role: "member", label: "Member", email: "member@umrt.test", note: "Posts tests and shoots, picks up open tasks, submits work, edits inventory, requests gear" },
  { role: "intern", label: "Intern", email: "intern@umrt.test", note: "Own tasks and attendance, views inventory, requests gear" },
  { role: "guest", label: "SAR guest", email: null, note: "Leader of another sub-team: the SAR section only" },
  { role: "pending", label: "Waiting for approval", email: "newbie@umrt.test", note: "Signed up and verified, waiting for the admin" },
] as const;

export type DemoRole = (typeof DEMO_ACCOUNTS)[number]["role"];
