import Link from "next/link";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/auth";
import { KIND_STYLE, eventKind } from "@/lib/labels";
import { fmtDateTime } from "@/lib/dates";
import type { Event } from "@prisma/client";

function Row({ e }: { e: Event }) {
  return (
    <li>
      <Link href={`/events/${e.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-white/5">
        <span className={`inline-flex w-16 shrink-0 items-center justify-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] font-semibold ${KIND_STYLE[eventKind(e.type)].chip}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${KIND_STYLE[eventKind(e.type)].dot}`} />{eventKind(e.type)}
        </span>
        <span className="font-medium">{e.title}</span>
        <span className="ml-auto text-sm text-slate-400">{fmtDateTime(e.startsAt)}</span>
      </Link>
    </li>
  );
}

export default async function EventsPage() {
  const viewer = await requireViewer();
  const now = new Date();
  const [upcoming, past] = await Promise.all([
    db.event.findMany({ where: { startsAt: { gte: now } }, orderBy: { startsAt: "asc" } }),
    db.event.findMany({ where: { startsAt: { lt: now } }, orderBy: { startsAt: "desc" }, take: 50 }),
  ]);
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="h1">Tests and shoots</h1>
        {viewer.perms.postEvents ? <Link href="/events/new" className="btn">Post a test or shoot</Link> : null}
      </div>
      <section className="card">
        <h2 className="h2 mb-2">Coming up</h2>
        {upcoming.length ? <ul>{upcoming.map((e) => <Row key={e.id} e={e} />)}</ul> : <p className="muted">Nothing scheduled.</p>}
      </section>
      <section className="card">
        <h2 className="h2 mb-2">Past</h2>
        {past.length ? <ul>{past.map((e) => <Row key={e.id} e={e} />)}</ul> : <p className="muted">No past events yet.</p>}
      </section>
    </div>
  );
}
