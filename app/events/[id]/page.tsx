import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/auth";
import { ATTENDANCE, KIND_STYLE, attendanceLabel, eventKind, eventTypeLabel, tagLabel } from "@/lib/labels";
import { fmtDate, fmtDateTime, fmtTime, localDayKey } from "@/lib/dates";
import { saveAttendance, saveRatings } from "@/app/actions/events";
import Flash from "@/components/Flash";
import SubmitButton from "@/components/SubmitButton";

export default async function EventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await requireViewer();
  const { id } = await params;
  const sp = await searchParams;
  const event = await db.event.findUnique({ where: { id }, include: { attendance: true, ratings: true } });
  if (!event) notFound();
  const members = await db.user.findMany({ where: { status: "APPROVED" }, orderBy: [{ tag: "asc" }, { name: "asc" }] });
  const att = new Map(event.attendance.map((a) => [a.userId, a]));
  const rat = new Map(event.ratings.map((r) => [r.userId, r]));
  const me = viewer.kind === "user" ? viewer.user.id : null;
  // Members and interns see only their own attendance; team leads and the admin see the whole crew.
  const visibleMembers = viewer.perms.manage ? members : members.filter((m) => m.id === me);
  // Who can be rated here: members and interns who came, never yourself.
  const rateable = members.filter((m) => (m.tag === "MEMBER" || m.tag === "ASSOCIATE_MEMBER" || m.tag === "INTERN") && m.id !== me && ["PRESENT", "LATE"].includes(att.get(m.id)?.status ?? ""));
  const kind = eventKind(event.type);
  const st = KIND_STYLE[kind];
  const subtype = eventTypeLabel(event.type);
  const upcoming = event.startsAt > new Date();
  const marked = event.attendance.length;
  const came = event.attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;

  return (
    <div className="space-y-6">
      <Flash ok={sp.saved === "att" ? "Attendance saved." : sp.saved === "rat" ? "Ratings saved." : null} />
      <Link href="/" className="muted inline-flex items-center gap-1 transition hover:text-white">← Back to calendar</Link>

      <div className={`card relative overflow-hidden bg-gradient-to-br ${st.soft} via-white/[0.03] to-white/[0.03]`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide uppercase ${st.chip}`}>
            <span className={`h-2 w-2 rounded-full ${st.dot}`} />{kind}
          </span>
          {subtype !== kind ? <span className="badge">{subtype}</span> : null}
          <span className="badge">{upcoming ? "Coming up" : "Done"}</span>
          {viewer.perms.postEvents ? <Link href={`/events/${event.id}/edit`} className="btn-secondary ml-auto">Edit</Link> : null}
        </div>
        <h1 className="h1 mt-3">{event.title}</h1>

        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <dt className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">Date</dt>
            <dd className="mt-1 font-medium text-white">{fmtDate(event.startsAt)}</dd>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <dt className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">Time</dt>
            <dd className="mt-1 font-medium text-white">
              {fmtTime(event.startsAt)}{event.endsAt ? ` – ${localDayKey(event.endsAt) === localDayKey(event.startsAt) ? fmtTime(event.endsAt) : fmtDateTime(event.endsAt)}` : ""}
            </dd>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <dt className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">Place</dt>
            <dd className="mt-1 font-medium text-white">{event.location || <span className="muted">Not set</span>}</dd>
          </div>
        </dl>

        {event.instructions ? (
          <div className="mt-5">
            <h2 className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">Instructions</h2>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{event.instructions}</p>
          </div>
        ) : null}

        <p className="muted mt-5">
          Posted by {event.createdBy}{event.googleEventId ? " · on the team Google Calendar" : ""}
          {marked ? ` · ${came} of ${marked} marked came` : ""}
        </p>
      </div>

      <section className="card">
        <h2 className="h2 mb-1">Crew attendance</h2>
        {viewer.perms.manage ? (
          <form action={saveAttendance} className="space-y-3">
            <input type="hidden" name="eventId" value={event.id} />
            <p className="muted">Mark who came. Only people marked Present or Late can be rated.</p>
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th>Name</th><th>Role</th><th>Attendance</th></tr></thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td>{m.name || m.email}</td>
                      <td>{tagLabel(m.tag)}</td>
                      <td>
                        <select name={`att_${m.id}`} defaultValue={att.get(m.id)?.status ?? ""} className="input max-w-44" aria-label={`Attendance for ${m.name || m.email}`}>
                          <option value="">Not marked</option>
                          {ATTENDANCE.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SubmitButton className="btn">Save attendance</SubmitButton>
          </form>
        ) : (
          <table className="table">
            <thead><tr><th>Name</th><th>Role</th><th>Attendance</th></tr></thead>
            <tbody>
              {visibleMembers.map((m) => (
                <tr key={m.id}>
                  <td>{m.name || "Unnamed member"}</td>
                  <td>{tagLabel(m.tag)}</td>
                  <td>{att.get(m.id) ? attendanceLabel(att.get(m.id)!.status) : <span className="muted">Not marked</span>}</td>
                </tr>
              ))}
              {visibleMembers.length === 0 ? <tr><td colSpan={3} className="muted">Not marked yet.</td></tr> : null}
            </tbody>
          </table>
        )}
      </section>

      {viewer.perms.rate ? (
        <section className="card">
          <h2 className="h2 mb-1">Ratings</h2>
          {rateable.length ? (
            <form action={saveRatings} className="space-y-3">
              <input type="hidden" name="eventId" value={event.id} />
              <p className="muted">Rate members, associate members and interns who came, 1 to 5. Team leads aren&apos;t rated, and you can&apos;t rate yourself.</p>
              <div className="overflow-x-auto">
                <table className="table">
                  <thead><tr><th>Name</th><th>Role</th><th>Rating</th><th>Note (only team leads and the admin see it)</th></tr></thead>
                  <tbody>
                    {rateable.map((m) => (
                      <tr key={m.id}>
                        <td>{m.name || m.email}</td>
                        <td>{tagLabel(m.tag)}</td>
                        <td>
                          <select name={`score_${m.id}`} defaultValue={rat.get(m.id)?.score?.toString() ?? ""} className="input max-w-28" aria-label={`Rating for ${m.name || m.email}`}>
                            <option value="">None</option>
                            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </td>
                        <td><input name={`note_${m.id}`} defaultValue={rat.get(m.id)?.note ?? ""} maxLength={1000} className="input" aria-label={`Note for ${m.name || m.email}`} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <SubmitButton className="btn">Save ratings</SubmitButton>
            </form>
          ) : <p className="muted">Nobody to rate yet. Members, associate members and interns can be rated once they&apos;re marked Present or Late.</p>}
        </section>
      ) : null}
    </div>
  );
}
