import "server-only";
import { env } from "./env";
import { demoMode } from "./demo";

type Mail = { to: string | string[]; subject: string; text: string; bcc?: boolean };

function smtp() {
  if (demoMode()) return null; // demo mode never sends real email: messages print in the terminal
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  return { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS };
}

// nodemailer is loaded only when an email is actually sent.
async function transport() {
  const s = smtp();
  if (!s) return null;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = s;
  const port = Number(SMTP_PORT || 465);
  const nodemailer = (await import("nodemailer")).default;
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

export function mailConfigured() {
  return smtp() !== null;
}

/** Sends an email. When SMTP is not set up (local development) the message
 *  is printed to the server console instead, so you can still sign in. */
export async function sendMail({ to, subject, text, bcc }: Mail): Promise<void> {
  const recipients = Array.isArray(to) ? to : [to];
  if (recipients.length === 0) return;
  const t = await transport();
  const from = process.env.MAIL_FROM || process.env.SMTP_USER || "no-reply@example.com";
  const fullSubject = `[${env.appName}] ${subject}`;
  if (!t) {
    // On the real site a missing SMTP setup is an error: never put codes in the server logs.
    if (process.env.NODE_ENV === "production" && !demoMode()) {
      throw new Error("Email is not set up: add SMTP_HOST, SMTP_USER and SMTP_PASS to the environment.");
    }
    console.log(`\n--- email (SMTP not set up) ---\nTo: ${recipients.join(", ")}\nSubject: ${fullSubject}\n\n${text}\n------------------------------\n`);
    return;
  }
  if (bcc) {
    // Many recipients: send in groups, each person hidden from the others.
    for (let i = 0; i < recipients.length; i += 40) {
      await t.sendMail({ from, to: from, bcc: recipients.slice(i, i + 40), subject: fullSubject, text });
    }
  } else {
    await t.sendMail({ from, to: recipients, subject: fullSubject, text });
  }
}
