import { env } from "./env";

/** Turns a value from <input type="datetime-local"> (no time zone) into a
 *  Date, reading it as the team's local time. */
export function parseLocalDateTime(v: string | null | undefined): Date | null {
  if (!v) return null;
  const d = new Date(`${v.length === 16 ? v + ":00" : v}${env.tzOffset}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function parseLocalDate(v: string | null | undefined): Date | null {
  if (!v) return null;
  return parseLocalDateTime(`${v}T23:59`);
}

/** Formats a Date for a datetime-local input, in the team's time zone. */
export function toLocalInput(d: Date | null | undefined): string {
  if (!d) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: env.timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** YYYY-MM-DD of a Date in the team's time zone. */
export function localDayKey(d: Date): string {
  return toLocalInput(d).slice(0, 10);
}

export function fmtDateTime(d: Date) {
  return new Intl.DateTimeFormat("en-BD", {
    timeZone: env.timeZone, weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit",
  }).format(d);
}

export function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("en-BD", {
    timeZone: env.timeZone, day: "numeric", month: "short", year: "numeric",
  }).format(d);
}

export function fmtTime(d: Date) {
  return new Intl.DateTimeFormat("en-BD", { timeZone: env.timeZone, hour: "numeric", minute: "2-digit" }).format(d);
}
