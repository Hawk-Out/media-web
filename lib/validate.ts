export function str(fd: FormData, key: string, max = 2000): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function optStr(fd: FormData, key: string, max = 2000): string | null {
  const v = str(fd, key, max);
  return v === "" ? null : v;
}

export function oneOf<T extends string>(v: string, allowed: readonly T[]): T | null {
  return (allowed as readonly string[]).includes(v) ? (v as T) : null;
}

export function isEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

/** SAR guest usernames: 3 to 30 small letters, numbers, dots, dashes or underscores. */
export function isUsername(v: string) {
  return /^[a-z0-9._-]{3,30}$/.test(v);
}

/** What's wrong with a new password (an error key), or null when it's fine. */
export function passwordProblem(password: string, confirmation: string): string | null {
  if (password !== confirmation) return "mismatch";
  if (password.length < 8) return "short";
  if (Buffer.byteLength(password, "utf8") > 72) return "long";
  return null;
}

export function safeUrl(v: string | null): string | null {
  if (!v) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
