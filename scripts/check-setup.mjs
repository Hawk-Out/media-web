// `npm run check`: checks that .env is ready for the real site (not demo mode).
// It tests the database connection and the SMTP login, and never prints secret values.
// `npm run check -- you@example.com` also sends a test email to that address.
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");
const e = process.env;
const to = process.argv.slice(2).find((a) => a.includes("@"));

let fails = 0, warns = 0;
const ok = (m) => console.log(`  \x1b[32mOK\x1b[0m    ${m}`);
const warn = (m) => { warns++; console.log(`  \x1b[33mWARN\x1b[0m  ${m}`); };
const fail = (m) => { fails++; console.log(`  \x1b[31mFAIL\x1b[0m  ${m}`); };
const has = (k) => (e[k] ?? "").trim() !== "";
const section = (t) => console.log(`\n${t}`);

section("Mode");
if (["1", "true", "yes"].includes((e.DEMO_MODE ?? "").trim().toLowerCase())) fail("DEMO_MODE is on. Leave it empty for the real site.");
else ok("Demo mode is off");

section("App");
if (!has("APP_URL")) fail("APP_URL is empty");
else if (/localhost|127\.0\.0\.1/.test(e.APP_URL)) warn(`APP_URL is ${e.APP_URL}. Fine locally; on Vercel set it to your https://… address (links in emails use it).`);
else if (!e.APP_URL.startsWith("https://")) warn("APP_URL should start with https://");
else ok(`APP_URL is ${e.APP_URL}`);

section("Sign-in");
if ((e.SESSION_SECRET ?? "").length < 32) fail("SESSION_SECRET is missing or shorter than 32 characters");
else ok(`SESSION_SECRET is set (${e.SESSION_SECRET.length} characters)`);
{
  const v = (e.ADMIN_PASSWORD_HASH ?? "").trim();
  const decoded = v.startsWith("$2") ? v : Buffer.from(v, "base64").toString("utf8");
  if (!v) fail("ADMIN_PASSWORD_HASH is empty. Run: npm run hash-password");
  else if (!decoded.startsWith("$2")) fail("ADMIN_PASSWORD_HASH is not a bcrypt hash. Run: npm run hash-password");
  else ok(`Admin password hash is set (sign in as "${e.ADMIN_USERNAME || "admin"}" at /admin-login)`);
}
if (!has("ALLOWED_EMAIL_DOMAINS")) warn("ALLOWED_EMAIL_DOMAINS is empty, so ANY email can sign up. Set it, e.g. uiu.ac.bd");
else ok(`Sign-up allowed for: ${e.ALLOWED_EMAIL_DOMAINS}`);

section("Database");
if (!has("DATABASE_URL")) fail("DATABASE_URL is empty");
else if (!/^postgres(ql)?:\/\//.test(e.DATABASE_URL)) fail("DATABASE_URL should start with postgresql://");
else {
  if (!/sslmode=require/.test(e.DATABASE_URL) && !/localhost|127\.0\.0\.1/.test(e.DATABASE_URL)) warn("DATABASE_URL has no ?sslmode=require (Neon needs it)");
  try {
    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient();
    try {
      await prisma.$queryRaw`SELECT 1`;
      ok("Connected to the database");
      try {
        const users = await prisma.user.count();
        ok(`Tables exist (${users} user${users === 1 ? "" : "s"})`);
      } catch {
        fail("Connected, but the tables are missing. Run: npx prisma db push");
      }
    } finally {
      await prisma.$disconnect();
    }
  } catch (err) {
    fail(`Could not connect to the database: ${String(err?.message ?? err).split("\n").filter(Boolean).pop()}`);
  }
}

section("Email (SMTP)");
const smtpKeys = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"];
const missing = smtpKeys.filter((k) => !has(k));
if (missing.length) fail(`${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} empty. Sign-up and reset codes can't be sent.`);
else {
  const port = Number(e.SMTP_PORT || 465);
  if (/gmail/.test(e.SMTP_HOST) && e.SMTP_PASS.replace(/\s/g, "").length !== 16) warn("Gmail app passwords are 16 characters. Make one under Google Account > Security > App passwords.");
  if (/\s/.test(e.SMTP_PASS)) warn("SMTP_PASS has spaces in it. Remove them.");
  if (!has("MAIL_FROM")) warn(`MAIL_FROM is empty; emails will come from ${e.SMTP_USER}. Suggested: MAIL_FROM=${e.APP_NAME || "Team Hub"} <${e.SMTP_USER}>`);
  else if (/gmail/.test(e.SMTP_HOST) && !e.MAIL_FROM.includes(e.SMTP_USER)) warn("With Gmail, MAIL_FROM should use the same address as SMTP_USER, or Gmail rewrites it.");
  try {
    const nodemailer = (await import("nodemailer")).default;
    const t = nodemailer.createTransport({ host: e.SMTP_HOST, port, secure: port === 465, auth: { user: e.SMTP_USER, pass: e.SMTP_PASS } });
    await t.verify();
    ok(`Logged in to ${e.SMTP_HOST}:${port} as ${e.SMTP_USER}`);
    if (to) {
      const from = e.MAIL_FROM || e.SMTP_USER;
      await t.sendMail({ from, to, subject: `[${e.APP_NAME || "Team Hub"}] Test email`, text: "If you can read this, email from the site works." });
      ok(`Test email sent to ${to} (check spam too)`);
    } else {
      console.log("        To send a test email: npm run check -- you@example.com");
    }
  } catch (err) {
    fail(`SMTP login failed: ${err?.message ?? err}`);
    if (/gmail/.test(e.SMTP_HOST)) console.log("        Gmail needs 2-Step Verification on and an App password (not your normal password).");
  }
}

section("Google Calendar (optional)");
const g = ["GOOGLE_SERVICE_ACCOUNT_EMAIL", "GOOGLE_PRIVATE_KEY", "GOOGLE_CALENDAR_ID"].filter(has);
if (g.length === 0) ok("Not set up: events just won't be copied to Google Calendar");
else if (g.length < 3) fail("Set all three GOOGLE_ values, or none");
else if (!e.GOOGLE_PRIVATE_KEY.includes("BEGIN PRIVATE KEY")) fail("GOOGLE_PRIVATE_KEY doesn't look like the private_key from the JSON file");
else ok("Google Calendar values are set (remember to share the calendar with the service account)");

section("Photos");
if (!has("BLOB_READ_WRITE_TOKEN")) warn("BLOB_READ_WRITE_TOKEN is empty. Fine locally (photos go to public/uploads); on Vercel create a Blob store or uploads will fail.");
else ok("Vercel Blob token is set");

console.log(`\n${fails ? `\x1b[31m${fails} problem${fails === 1 ? "" : "s"} to fix\x1b[0m` : "\x1b[32mReady\x1b[0m"}${warns ? `, ${warns} warning${warns === 1 ? "" : "s"}` : ""}.\n`);
process.exit(fails ? 1 : 0);
