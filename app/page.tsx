import Link from "next/link";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/auth";
import { env } from "@/lib/env";
import { KIND_STYLE, eventKind, eventTypeColor, taskStatusLabel } from "@/lib/labels";
import { fmtDate, fmtDateTime, localDayKey, parseLocalDateTime } from "@/lib/dates";
import MonthCalendar, { monthGrid } from "@/components/MonthCalendar";
import { sarStatusLabel } from "@/lib/sar";

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const todayKey = localDayKey(new Date());
  const m = /^(\d{4})-(\d{2})$/.exec(sp.month ?? "") ?? /^(\d{4})-(\d{2})/.exec(todayKey)!;
  const year = Number(m[1]);
  const month = Math.min(12, Math.max(1, Number(m[2])));
  // Everything the grid shows, including the days of the months before and after.
  const grid = monthGrid(year, month);
  const start = parseLocalDateTime(`${grid[0].key}T00:00`)!;
  const end = new Date(parseLocalDateTime(`${grid.at(-1)!.key}T00:00`)!.getTime() + 86_400_000);

  const me = viewer.kind === "user" ? viewer.user.id : "__none__";
  const [monthEvents, monthSar, upcomingEvents, upcomingSar, myTasks, pendingCount, openComplaints, reviewCount, gearCount] = await Promise.all([
    db.event.findMany({ where: { startsAt: { gte: start, lt: end } }, orderBy: { startsAt: "asc" } }),
    db.sarShoot.findMany({ where: { date: { gte: start, lt: end } }, orderBy: { date: "asc" } }),
    db.event.findMany({ where: { startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" }, take: 6 }),
    db.sarShoot.findMany({ where: { date: { gte: new Date() }, status: { not: "DONE" } }, orderBy: { date: "asc" }, take: 6 }),
    viewer.kind === "user"
      ? db.task.findMany({ where: { assigneeId: viewer.user.id, status: { notIn: ["DONE", "COMPLETED"] } }, orderBy: { dueDate: "asc" } })
      : Promise.resolve([]),
    viewer.perms.admin ? db.user.count({ where: { status: "PENDING", emailVerifiedAt: { not: null } } }) : Promise.resolve(0),
    viewer.perms.readComplaints ? db.complaint.count({ where: { resolved: false } }) : Promise.resolve(0),
    viewer.perms.manage ? db.task.count({ where: { status: "SUBMITTED_FOR_REVIEW", NOT: { assigneeId: me } } }) : Promise.resolve(0),
    viewer.perms.manage ? db.gearRequest.count({ where: { status: "PENDING" } }) : Promise.resolve(0),
  ]);

  // Coming up: tests, shoots and SAR shoots together, soonest first.
  const upcoming = [
    ...upcomingEvents.map((e) => ({ id: e.id, at: e.startsAt, title: e.title, href: `/events/${e.id}`, dot: eventTypeColor(e.type), kind: eventKind(e.type) as string, kindClass: KIND_STYLE[eventKind(e.type)].text, extra: "" })),
    ...upcomingSar.map((r) => ({ id: r.id, at: r.date, title: r.topic, href: `/sar?open=${r.id}#sar-${r.id}`, dot: "bg-violet-400", kind: `SAR · ${r.subTeam}`, kindClass: "text-violet-300", extra: ` · ${sarStatusLabel(r.status)}` })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">Hi <span className="gradient-text">{viewer.name}</span></h1>
        {viewer.perms.postEvents ? <Link href="/events/new" className="btn">Post a test or shoot</Link> : null}
      </div>

      {viewer.perms.manage && (pendingCount > 0 || openComplaints > 0 || reviewCount > 0 || gearCount > 0) ? (
        <div className="flex flex-wrap gap-3 text-sm">
          {reviewCount > 0 ? <Link href="/tasks" className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-amber-200 transition hover:bg-amber-500/20">{reviewCount} task{reviewCount > 1 ? "s" : ""} waiting for review</Link> : null}
          {gearCount > 0 ? <Link href="/components#requests" className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-sky-200 transition hover:bg-sky-500/20">{gearCount} gear request{gearCount > 1 ? "s" : ""} to review</Link> : null}
          {pendingCount > 0 ? <Link href="/members?tab=people" className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-amber-200 transition hover:bg-amber-500/20">{pendingCount} sign-up{pendingCount > 1 ? "s" : ""} waiting for approval</Link> : null}
          {openComplaints > 0 ? <Link href="/complaints" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-rose-200 transition hover:bg-rose-500/20">{openComplaints} open complaint{openComplaints > 1 ? "s" : ""}</Link> : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-2">
          <MonthCalendar year={year} month={month} events={monthEvents} sar={monthSar} todayKey={todayKey} />
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
            {(["Test", "Shoot"] as const).map((k) => (
              <span key={k} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${KIND_STYLE[k].dot}`} />{k}</span>
            ))}
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-violet-400" />SAR shoot</span>
            <span className="text-slate-500">Hover an event for the time, click it for everything.</span>
          </div>
          {process.env.GOOGLE_CALENDAR_ID ? (
            <p className="muted">Every event here is also on the team Google Calendar. Times are in {env.timeZone}.</p>
          ) : null}
        </div>

        <div className="space-y-6">
          <section className="card">
            <h2 className="h2 mb-2">Coming up</h2>
            {upcoming.length ? (
              <ul className="space-y-2">
                {upcoming.map((e) => (
                  <li key={e.id}>
                    <Link href={e.href} className="flex items-start gap-2 hover:underline">
                      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${e.dot}`} />
                      <span>
                        <span className="block text-sm font-medium">{e.title}</span>
                        <span className="block text-xs text-slate-400"><span className={e.kindClass}>{e.kind}</span> · {fmtDateTime(e.at)}{e.extra}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="muted">Nothing scheduled yet.</p>}
          </section>

          {viewer.kind === "user" ? (
            <section className="card">
              <h2 className="h2 mb-2">My open tasks</h2>
              {myTasks.length ? (
                <ul className="space-y-2 text-sm">
                  {myTasks.map((t) => (
                    <li key={t.id}>
                      <Link href="/tasks" className="hover:underline">{t.title}</Link>
                      <span className="block text-xs text-slate-400">{taskStatusLabel(t.status)}{t.dueDate ? ` · due ${fmtDate(t.dueDate)}` : ""}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="muted">No open tasks.</p>}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
