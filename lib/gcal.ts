import "server-only";
// The Google client is loaded only when Calendar is set up and an event is saved, so pages
// that never touch Google don't carry its large library.
import type { Event } from "@prisma/client";
import { env } from "./env";
import { eventTypeLabel } from "./labels";
import { demoMode } from "./demo";

function settings() {
  if (demoMode()) return null; // sample events must never reach the real team calendar
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const calendarId = process.env.GOOGLE_CALENDAR_ID;
  if (!email || !key || !calendarId) return null;
  return { email, key, calendarId };
}

async function client() {
  const s = settings();
  if (!s) return null;
  const { calendar, auth } = await import("@googleapis/calendar");
  const jwt = new auth.JWT({ email: s.email, key: s.key, scopes: ["https://www.googleapis.com/auth/calendar.events"] });
  return { api: calendar({ version: "v3", auth: jwt }), calendarId: s.calendarId };
}

export function googleCalendarConfigured() {
  return settings() !== null;
}

function body(e: Event) {
  const end = e.endsAt ?? new Date(e.startsAt.getTime() + 60 * 60 * 1000);
  return {
    summary: `${e.title} (${eventTypeLabel(e.type)})`,
    location: e.location ?? undefined,
    description: [e.instructions ?? "", `${env.appUrl}/events/${e.id}`].filter(Boolean).join("\n\n"),
    start: { dateTime: e.startsAt.toISOString(), timeZone: env.timeZone },
    end: { dateTime: end.toISOString(), timeZone: env.timeZone },
  };
}

/** Creates or updates the event in the team Google Calendar.
 *  Returns the Google event id, or null when Calendar is not set up or fails.
 *  A failure never stops the app from saving the event. */
export async function pushEvent(e: Event): Promise<string | null> {
  const c = await client();
  if (!c) return null;
  try {
    if (e.googleEventId) {
      await c.api.events.update({ calendarId: c.calendarId, eventId: e.googleEventId, requestBody: body(e) });
      return e.googleEventId;
    }
    const res = await c.api.events.insert({ calendarId: c.calendarId, requestBody: body(e) });
    return res.data.id ?? null;
  } catch (err) {
    console.error("Google Calendar push failed:", err);
    return e.googleEventId ?? null;
  }
}

export async function removeEvent(googleEventId: string | null) {
  if (!googleEventId) return;
  const c = await client();
  if (!c) return;
  try {
    await c.api.events.delete({ calendarId: c.calendarId, eventId: googleEventId });
  } catch (err) {
    console.error("Google Calendar delete failed:", err);
  }
}
