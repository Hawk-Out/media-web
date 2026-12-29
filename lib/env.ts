// Central place for settings read from environment variables.

export const env = {
  appUrl: (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  appName: process.env.APP_NAME ?? "Team Hub",
  timeZone: process.env.APP_TIMEZONE ?? "Asia/Dhaka",
  tzOffset: process.env.APP_TZ_OFFSET ?? "+06:00",
  adminUsername: process.env.ADMIN_USERNAME ?? "admin",
};

/** Email domains that may sign up, from ALLOWED_EMAIL_DOMAINS (comma-separated, e.g. "uiu.ac.bd").
 *  A sub-domain counts too (bscse.uiu.ac.bd fits uiu.ac.bd). Empty = any domain (local testing). */
export function allowedEmailDomains(): string[] {
  return (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

export function emailDomainAllowed(email: string, extra: string[] = []): boolean {
  const allowed = [...allowedEmailDomains(), ...extra];
  if (allowedEmailDomains().length === 0) return true;
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return allowed.some((d) => domain === d || domain.endsWith(`.${d}`));
}

/** Reads ADMIN_PASSWORD_HASH. Accepts a base64-encoded bcrypt hash (what the
 *  hash script prints) or a raw bcrypt hash. */
export function adminPasswordHash(): string | null {
  const v = (process.env.ADMIN_PASSWORD_HASH ?? "").trim();
  if (!v) return null;
  if (v.startsWith("$2")) return v;
  try {
    const decoded = Buffer.from(v, "base64").toString("utf8");
    return decoded.startsWith("$2") ? decoded : null;
  } catch {
    return null;
  }
}
