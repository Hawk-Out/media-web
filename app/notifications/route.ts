import type { NextRequest } from "next/server";
import { getViewer } from "@/lib/auth";
import { inbox, markRead, readerKey } from "@/lib/notify";

// The bell (components/NotificationBell.tsx) reads and updates itself here. Everyone only ever
// sees and changes their own notifications: the reader comes from the session, never the request.

const noStore = { headers: { "Cache-Control": "no-store" } };

async function reader() {
  const v = await getViewer();
  return v && readerKey(v) ? v : null;
}

export async function GET() {
  const v = await reader();
  if (!v) return Response.json({ error: "Not signed in" }, { status: 401 });
  return Response.json(await inbox(v), noStore);
}

/** { id } marks one read; { upTo: ISO time } marks everything up to then. */
export async function POST(req: NextRequest) {
  const v = await reader();
  if (!v) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { id?: unknown; upTo?: unknown } | null;
  if (typeof body?.id === "string" && body.id.length <= 60) await markRead(v, { id: body.id });
  else if (typeof body?.upTo === "string" && !Number.isNaN(Date.parse(body.upTo))) await markRead(v, { upTo: new Date(body.upTo) });
  else return Response.json({ error: "Bad request" }, { status: 400 });
  return Response.json(await inbox(v), noStore);
}
