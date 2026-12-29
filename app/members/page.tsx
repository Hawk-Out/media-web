import Link from "next/link";
import type { Attendance, Event, MemberTag, Rating, User } from "@prisma/client";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/auth";
import { KIND_STYLE, NEXT_TAG, TAGS, attendanceLabel, eventKind, roleLabel, tagLabel } from "@/lib/labels";
import { fmtDate } from "@/lib/dates";
import { createGuest, resetGuestPassword, setGuestOn } from "@/app/actions/guests";
import { SAR_SUB_TEAMS } from "@/lib/sar";
import { approveUser, promoteOneStep, rejectUser, renameUser, setAccountOn, setRole } from "@/app/actions/members";
import Avatar from "@/components/Avatar";
import RoleChip from "@/components/RoleChip";
import Flash from "@/components/Flash";
import SubmitButton from "@/components/SubmitButton";

/**
 * Members: one place for the crew, their attendance and their ratings.
 * - Team: everyone's profile card, with attendance rate and rating average where the viewer may see them.
 * - Attendance: team leads and the admin see everyone's; members and interns see only their own.
 * - Ratings: team leads and the admin see all scores and notes; others see only their own scores.
 *   Team leads are never rated, so they have no ratings of their own.
 * - People: the admin approves sign-ups and picks each role, changes roles, turns accounts off and
 *   team leads promote one step (Intern → Associate member → Member). Role history shows who changed what.
 * Attendance and ratings are still given on each event's page.
 */

type Tab = "team" | "attendance" | "ratings" | "people";
type AttRow = Attendance & { event: Event };
type RatRow = Rating & { event: Event };

const pct = (n: number | null) => (n === null ? "—" : `${n}%`);
const avgOf = (rows: RatRow[]) => (rows.length ? rows.reduce((s, r) => s + r.score, 0) / rows.length : null);

function stats(att: AttRow[]) {
  const c = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 };
  for (const a of att) c[a.status]++;
  const marked = c.PRESENT + c.LATE + c.ABSENT + c.EXCUSED;
  return { ...c, marked, rate: marked ? Math.round(((c.PRESENT + c.LATE) / marked) * 100) : null };
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 24 24" className={`h-3.5 w-3.5 ${i <= Math.round(value) ? "text-mars-400" : "text-white/15"}`} fill="currentColor" aria-hidden>
          <path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3Z" />
        </svg>
      ))}
    </span>
  );
}

function RateBar({ rate }: { rate: number | null }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div className="h-full rounded-full bg-gradient-to-r from-mars-400 to-mars-600" style={{ width: `${rate ?? 0}%` }} />
    </div>
  );
}

export default async function MembersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const tabs: { id: Tab; label: string }[] = [
    { id: "team", label: "Team" },
    { id: "attendance", label: viewer.perms.manage ? "Attendance" : "My attendance" },
    { id: "ratings", label: viewer.perms.manage ? "Ratings" : "My ratings" },
    ...(viewer.perms.manage ? [{ id: "people" as Tab, label: viewer.perms.admin ? "People & approvals" : "People" }] : []),
  ];
  const tab: Tab = tabs.some((t) => t.id === sp.tab) ? (sp.tab as Tab) : "team";
  const me = viewer.kind === "user" ? viewer.user.id : null;
  const seeAll = viewer.perms.manage; // team leads and the admin
  const canSeeRatings = (userId: string) => seeAll || userId === me;
  const canSeeAttendance = (userId: string) => seeAll || userId === me;
  const staff = viewer.perms.manage; // team leads and the admin see emails and phone numbers

  const [members, attendance, ratings, pendingCount, pastEvents] = await Promise.all([
    db.user.findMany({ where: { status: "APPROVED" }, orderBy: [{ tag: "asc" }, { name: "asc" }] }),
    // Members and interns only ever load their own attendance and ratings.
    db.attendance.findMany({ where: seeAll ? {} : { userId: me ?? "__none__" }, include: { event: true } }),
    db.rating.findMany({ where: seeAll ? {} : { userId: me ?? "__none__" }, include: { event: true } }),
    viewer.perms.admin ? db.user.count({ where: { status: "PENDING", emailVerifiedAt: { not: null } } }) : Promise.resolve(0),
    db.event.count({ where: { startsAt: { lt: new Date() } } }),
  ]);

  const attBy = new Map<string, AttRow[]>();
  for (const a of attendance) attBy.set(a.userId, [...(attBy.get(a.userId) ?? []), a]);
  const ratBy = new Map<string, RatRow[]>();
  for (const r of ratings) ratBy.set(r.userId, [...(ratBy.get(r.userId) ?? []), r]);
  const byNewest = <T extends { event: Event }>(rows: T[]) => [...rows].sort((a, b) => b.event.startsAt.getTime() - a.event.startsAt.getTime());
  const nameOf = (u: User) => u.name || (staff ? u.email : "Unnamed member");

  const selected = members.find((m) => m.id === sp.member) ?? null;
  const selAtt = selected ? byNewest(attBy.get(selected.id) ?? []) : [];
  const selRat = selected ? byNewest(ratBy.get(selected.id) ?? []) : [];
  const myRatings = byNewest(me ? ratBy.get(me) ?? [] : []);
  const myAvg = avgOf(myRatings);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">Members</h1>
          <p className="muted">The crew, who showed up and how it went. Mark attendance and give ratings on each event&apos;s page.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-slate-400">{members.length} approved · {pastEvents} past event{pastEvents === 1 ? "" : "s"}</p>
          {viewer.perms.exportAll ? <a href="/export/workbook" className="btn-secondary"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 4h16v16H4zM4 9h16M4 14h16M10 4v16" /></svg>Excel workbook</a> : null}
        </div>
      </div>

      <nav className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 text-sm" aria-label="Members sections">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/members?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 transition-colors duration-200 ${tab === t.id ? "bg-white/10 text-white shadow-[inset_0_-2px_0_0_var(--color-accent)]" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}
          >
            {t.label}
            {t.id === "people" && pendingCount > 0 ? <span className="rounded-full bg-amber-500/25 px-1.5 text-[11px] font-semibold text-amber-200">{pendingCount}</span> : null}
          </Link>
        ))}
      </nav>

      {tab === "team" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((m) => {
              const s = stats(attBy.get(m.id) ?? []);
              const avg = canSeeRatings(m.id) ? avgOf(ratBy.get(m.id) ?? []) : null;
              const active = selected?.id === m.id;
              return (
                <Link
                  key={m.id}
                  href={`/members?tab=team&member=${m.id}#member`}
                  className={`card group block p-4 transition duration-300 hover:-translate-y-0.5 hover:border-mars-400/40 hover:bg-white/[0.06] ${active ? "border-mars-400/50 bg-white/[0.06]" : ""}`}
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={nameOf(m)} src={m.avatarUrl} className="h-11 w-11" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-white">{nameOf(m)}{m.id === me ? <span className="muted"> (you)</span> : null}</p>
                      <RoleChip role={m.tag} className="mt-0.5" />
                    </div>
                  </div>
                  {m.skills.length ? (
                    <div className="mt-3 flex flex-wrap gap-1">
                      {m.skills.slice(0, 4).map((sk) => <span key={sk} className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-slate-300 ring-1 ring-white/10">{sk}</span>)}
                    </div>
                  ) : null}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Attendance</span><span className="font-medium text-slate-200">{canSeeAttendance(m.id) ? pct(s.rate) : <span className="text-slate-500">Private</span>}</span>
                    </div>
                    {canSeeAttendance(m.id) ? <RateBar rate={s.rate} /> : null}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                    <span>Rating</span>
                    {m.tag === "TEAM_LEAD" ? <span className="text-slate-500">Not rated</span>
                      : !canSeeRatings(m.id) ? <span className="text-slate-500">Private</span>
                      : avg !== null ? <span className="flex items-center gap-2"><Stars value={avg} /><span className="font-medium text-slate-200">{avg.toFixed(1)}</span></span>
                      : <span>No ratings yet</span>}
                  </div>
                </Link>
              );
            })}
            {members.length === 0 ? <p className="muted">No approved members yet.</p> : null}
          </div>

          {selected ? (
            <section id="member" className="card scroll-mt-24 space-y-4">
              <div className="flex flex-wrap items-center gap-4">
                <Avatar name={nameOf(selected)} src={selected.avatarUrl} className="h-16 w-16" textClass="text-lg" />
                <div className="min-w-0">
                  <h2 className="h2">{nameOf(selected)}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <RoleChip role={selected.tag} />
                    <span className="muted">Joined {fmtDate(selected.createdAt)}</span>
                    {staff ? <span className="muted break-all">· {selected.email}{selected.phone ? ` · ${selected.phone}` : ""}</span> : null}
                  </div>
                </div>
                <div className="ml-auto flex items-center gap-3">
                  {selected.id === me ? <Link href="/profile" className="btn-secondary">Edit my profile</Link> : null}
                  <Link href="/members?tab=team" scroll={false} className="muted underline">Close</Link>
                </div>
              </div>
              {selected.bio || selected.skills.length || selected.facebookUrl || selected.instagramUrl || selected.portfolioUrl ? (
                <div className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-4">
                  {selected.bio ? <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{selected.bio}</p> : null}
                  {selected.skills.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selected.skills.map((sk) => <span key={sk} className="rounded-full bg-mars-500/15 px-2.5 py-0.5 text-xs text-mars-100 ring-1 ring-mars-400/30">{sk}</span>)}
                    </div>
                  ) : null}
                  <div className="flex flex-wrap gap-3 text-sm">
                    {selected.facebookUrl ? <a href={selected.facebookUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">Facebook</a> : null}
                    {selected.instagramUrl ? <a href={selected.instagramUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">Instagram</a> : null}
                    {selected.portfolioUrl ? <a href={selected.portfolioUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">Portfolio</a> : null}
                  </div>
                </div>
              ) : null}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-slate-200">Attendance</h3>
                  {!canSeeAttendance(selected.id) ? <p className="muted">Each person sees only their own attendance.</p> : <ul className="space-y-1">
                    {selAtt.map((a) => (
                      <li key={a.id}>
                        <Link href={`/events/${a.eventId}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition hover:bg-white/5">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${KIND_STYLE[eventKind(a.event.type)].dot}`} />
                          <span className="truncate">{a.event.title}</span>
                          <span className="muted ml-auto shrink-0">{fmtDate(a.event.startsAt)}</span>
                          <span className={`badge shrink-0 ${a.status === "PRESENT" ? "text-emerald-200" : a.status === "LATE" ? "text-amber-200" : a.status === "ABSENT" ? "text-rose-200" : ""}`}>{attendanceLabel(a.status)}</span>
                        </Link>
                      </li>
                    ))}
                    {selAtt.length === 0 ? <li className="muted">No attendance marked yet.</li> : null}
                  </ul>}
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-slate-200">Ratings</h3>
                  {selected.tag === "TEAM_LEAD" ? <p className="muted">Team leads aren&apos;t rated.</p> : canSeeRatings(selected.id) ? (
                    <ul className="space-y-1">
                      {selRat.map((r) => (
                        <li key={r.id} className="rounded-lg px-2 py-1.5 text-sm">
                          <div className="flex items-center gap-2">
                            <Link href={`/events/${r.eventId}`} className="truncate hover:underline">{r.event.title}</Link>
                            <span className="ml-auto shrink-0"><Stars value={r.score} /></span>
                          </div>
                          {seeAll && r.note ? <p className="mt-0.5 text-xs whitespace-pre-wrap text-slate-400">{r.note} <span className="text-slate-500">· {r.ratedBy}</span></p> : null}
                        </li>
                      ))}
                      {selRat.length === 0 ? <li className="muted">No ratings yet.</li> : null}
                    </ul>
                  ) : <p className="muted">Only the admin, team leads and the person themselves see ratings.</p>}
                </div>
              </div>
            </section>
          ) : (
            <p className="muted">Pick a person to see their attendance and ratings event by event.</p>
          )}
        </>
      ) : null}

      {tab === "attendance" ? (
        <>
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>Name</th><th>Tag</th><th>Present</th><th>Late</th><th>Absent</th><th>Excused</th><th className="w-48">Attendance rate</th></tr></thead>
              <tbody>
                {members.filter((m) => canSeeAttendance(m.id)).map((m) => {
                  const s = stats(attBy.get(m.id) ?? []);
                  return (
                    <tr key={m.id}>
                      <td><Link href={`/members?tab=team&member=${m.id}#member`} className="hover:underline">{nameOf(m)}</Link></td>
                      <td>{tagLabel(m.tag)}</td>
                      <td>{s.PRESENT}</td><td>{s.LATE}</td><td>{s.ABSENT}</td><td>{s.EXCUSED}</td>
                      <td>
                        {s.rate === null ? <span className="muted">No records</span> : (
                          <div className="flex items-center gap-2"><RateBar rate={s.rate} /><span className="w-10 shrink-0 text-right">{s.rate}%</span></div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted">{seeAll ? "Team leads and the admin see everyone's attendance." : "You see only your own attendance."} The rate is (present + late) ÷ events where the person was marked. Attendance counts toward ratings.</p>
        </>
      ) : null}

      {tab === "ratings" && seeAll ? (
        <>
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>Name</th><th>Tag</th><th>Events rated</th><th>Average</th><th></th></tr></thead>
              <tbody>
                {members.filter((m) => m.tag !== "TEAM_LEAD").map((m) => {
                  const rows = ratBy.get(m.id) ?? [];
                  const avg = avgOf(rows);
                  return (
                    <tr key={m.id}>
                      <td>{nameOf(m)}</td>
                      <td>{tagLabel(m.tag)}</td>
                      <td>{rows.length}</td>
                      <td>{avg === null ? "—" : <span className="flex items-center gap-2"><Stars value={avg} />{avg.toFixed(1)}</span>}</td>
                      <td><Link href={`/members?tab=team&member=${m.id}#member`} className="underline">Notes</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted">Give or change a rating on the event page, next to attendance. Ratings are private: each person sees only their own, team leads and the admin see all. Team leads aren&apos;t rated.</p>
        </>
      ) : null}

      {tab === "ratings" && !seeAll ? (
        <>
          <p className="muted">{myAvg !== null ? `Average ${myAvg.toFixed(1)} out of 5 over ${myRatings.length} event${myRatings.length === 1 ? "" : "s"}.` : "No ratings yet."}</p>
          <div className="card">
            <table className="table">
              <thead><tr><th>Event</th><th>Date</th><th>Rating</th></tr></thead>
              <tbody>
                {myRatings.map((r) => (
                  <tr key={r.id}>
                    <td><Link href={`/events/${r.eventId}`} className="hover:underline">{r.event.title}</Link> <span className="muted">({eventKind(r.event.type)})</span></td>
                    <td>{fmtDate(r.event.startsAt)}</td>
                    <td><span className="flex items-center gap-2"><Stars value={r.score} />{r.score} / 5</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {tab === "people" && viewer.perms.manage ? <People admin={viewer.perms.admin} error={sp.error} saved={!!sp.saved} /> : null}
      {tab === "people" && viewer.perms.admin ? <SarGuests sp={sp} /> : null}
    </div>
  );
}

const PEOPLE_ERRORS: Record<string, string> = {
  role: "Please pick a role.",
  gone: "That person or request is no longer there.",
  unverified: "That person hasn't verified their email yet.",
  notapproved: "Approve the person first.",
  notpromotable: "Only interns and associate members can be promoted here, one step at a time.",
};

const STATUS_LABEL: Record<string, string> = { PENDING: "Waiting", APPROVED: "Active", DISABLED: "Turned off", REJECTED: "Rejected" };

async function People({ admin, error, saved }: { admin: boolean; error?: string; saved: boolean }) {
  const [users, history] = await Promise.all([
    db.user.findMany({ orderBy: [{ status: "asc" }, { createdAt: "asc" }] }),
    db.roleChange.findMany({ orderBy: { createdAt: "desc" }, take: 30, include: { user: true } }),
  ]);
  const waiting = users.filter((u) => u.status === "PENDING" && u.emailVerifiedAt);
  const unverified = users.filter((u) => u.status === "PENDING" && !u.emailVerifiedAt);
  const active = users.filter((u) => u.status === "APPROVED");
  const closed = users.filter((u) => u.status === "DISABLED" || u.status === "REJECTED");
  const roleOptions = TAGS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>);
  const who = (u: User) => u.name || u.email;

  return (
    <div className="space-y-6">
      <Flash error={error ? PEOPLE_ERRORS[error] ?? "That didn't work." : null} ok={saved ? "Saved." : null} />

      {admin ? (
        <section className="space-y-2">
          <h2 className="h2">Sign-up requests</h2>
          <p className="muted">Check who each person is, pick their role and approve them. People can&apos;t pick their own role.</p>
          {waiting.map((u) => (
            <div key={u.id} className="card flex flex-wrap items-center gap-3">
              <Avatar name={who(u)} src={u.avatarUrl} className="h-9 w-9" textClass="text-xs" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-white">{u.name || "No name"}</p>
                <p className="muted break-all">{u.email}{u.phone ? ` · ${u.phone}` : ""} · signed up {fmtDate(u.createdAt)}</p>
              </div>
              <form action={approveUser} className="flex items-center gap-2">
                <input type="hidden" name="id" value={u.id} />
                <select name="tag" defaultValue="INTERN" className="input" aria-label={`Role for ${u.email}`}>{roleOptions}</select>
                <SubmitButton className="btn">Approve</SubmitButton>
              </form>
              <form action={rejectUser}><input type="hidden" name="id" value={u.id} /><SubmitButton className="btn-secondary">Reject</SubmitButton></form>
            </div>
          ))}
          {waiting.length === 0 ? <p className="muted">No requests waiting.</p> : null}
          {unverified.length > 0 ? (
            <p className="muted">Not verified yet (they haven&apos;t entered their email code): {unverified.map((u) => u.email).join(", ")}</p>
          ) : null}
        </section>
      ) : null}

      <section className="space-y-2">
        <h2 className="h2">Team</h2>
        <p className="muted">{admin
          ? "Change roles or turn an account off. Only you can make someone a team lead."
          : "You can promote an intern to member. Only the admin can make a team lead or change other roles."}</p>
        <div className="space-y-2">
          {active.map((u) => (
            <div key={u.id} className="card flex flex-wrap items-center gap-3">
              <Avatar name={who(u)} src={u.avatarUrl} className="h-9 w-9" textClass="text-xs" />
              <div className="min-w-0 flex-1">
                {admin ? (
                  <form action={renameUser} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={u.id} />
                    <input name="name" defaultValue={u.name ?? ""} placeholder="Name" className="input max-w-56 py-1" aria-label={`Name for ${u.email}`} />
                    <SubmitButton className="muted underline">Save name</SubmitButton>
                  </form>
                ) : <p className="font-medium text-white">{who(u)}</p>}
                <p className="muted break-all">{u.email}</p>
              </div>
              <RoleChip role={u.tag} />
              {admin ? (
                <>
                  <form action={setRole} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={u.id} />
                    <select name="tag" defaultValue={u.tag} className="input" aria-label={`Role for ${u.email}`}>{roleOptions}</select>
                    <SubmitButton className="btn-secondary">Set role</SubmitButton>
                  </form>
                  <form action={setAccountOn}>
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="on" value="0" />
                    <SubmitButton className="btn-secondary text-rose-200">Turn off</SubmitButton>
                  </form>
                </>
              ) : NEXT_TAG[u.tag] ? (
                <form action={promoteOneStep}>
                  <input type="hidden" name="id" value={u.id} />
                  <SubmitButton className="btn-secondary">Promote to {tagLabel(NEXT_TAG[u.tag]!).toLowerCase()}</SubmitButton>
                </form>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {admin && closed.length > 0 ? (
        <section className="space-y-2">
          <h2 className="h2">Turned off and rejected</h2>
          {closed.map((u) => (
            <div key={u.id} className="card flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-white">{who(u)}</p>
                <p className="muted break-all">{u.email} · {STATUS_LABEL[u.status]}</p>
              </div>
              <form action={setAccountOn}>
                <input type="hidden" name="id" value={u.id} />
                <input type="hidden" name="on" value="1" />
                <SubmitButton className="btn-secondary">{u.status === "REJECTED" ? "Back to requests" : "Turn back on"}</SubmitButton>
              </form>
            </div>
          ))}
        </section>
      ) : null}

      <section className="space-y-2">
        <h2 className="h2">Role history</h2>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>When</th><th>Person</th><th>Change</th><th>By</th></tr></thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="whitespace-nowrap">{fmtDate(h.createdAt)}</td>
                  <td>{who(h.user)}</td>
                  <td>{h.fromTag ? `${tagLabel(h.fromTag)} → ${tagLabel(h.toTag)}` : `Approved as ${tagLabel(h.toTag)}`}</td>
                  <td>{h.byName} <span className="muted">({roleLabel(h.byRole as MemberTag | "ADMIN")})</span></td>
                </tr>
              ))}
              {history.length === 0 ? <tr><td colSpan={4} className="muted">No role changes yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

const GUEST_ERRORS: Record<string, string> = {
  name: "Please type the guest's name.",
  team: "Please pick their sub-team.",
  username: "Usernames are 3 to 30 characters: letters, numbers, dots, dashes or underscores, with no spaces.",
  taken: "That username is already used. Please pick another.",
  short: "Please use a password of at least 8 characters.",
  long: "That password is too long. Please use a shorter one.",
  gone: "That guest is no longer there.",
};
const GUEST_OK: Record<string, string> = {
  added: "Guest added. Send them the username and password: the password can't be shown again.",
  password: "New password set, and the guest is signed out everywhere. Send them the new one.",
};

/** Admin only: logins for the leaders of the other sub-teams. They open the SAR section and nothing else. */
async function SarGuests({ sp }: { sp: Record<string, string | undefined> }) {
  const guests = await db.sarGuest.findMany({ orderBy: [{ subTeam: "asc" }, { name: "asc" }] });
  return (
    <section id="sar-guests" className="scroll-mt-24 space-y-2">
      <h2 className="h2">SAR guests</h2>
      <p className="muted">Logins for the leaders of the other sub-teams. They can add and update SAR shoots, and can&apos;t open anything else. They sign in on the normal sign-in page.</p>
      <Flash error={sp.guestError ? GUEST_ERRORS[sp.guestError] ?? "That didn't work." : null} ok={sp.guestOk ? GUEST_OK[sp.guestOk] ?? null : null} />

      <form action={createGuest} className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end">
        <div>
          <label className="label" htmlFor="guest-name">Name</label>
          <input id="guest-name" name="name" required maxLength={80} defaultValue={sp.gName ?? ""} autoComplete="off" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="guest-team">Sub-team</label>
          <select id="guest-team" name="subTeam" required defaultValue={SAR_SUB_TEAMS.find((t) => t.name === sp.gTeam)?.name ?? ""} className="input">
            <option value="" disabled>Pick a sub-team</option>
            {SAR_SUB_TEAMS.map((t) => <option key={t.name}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="guest-username">Username</label>
          <input id="guest-username" name="username" required minLength={3} maxLength={30} defaultValue={sp.gUser ?? ""} autoComplete="off" autoCapitalize="none" spellCheck={false} className="input" placeholder="e.g. arm.lead" />
        </div>
        <div>
          <label className="label" htmlFor="guest-password">Password</label>
          <input id="guest-password" name="password" required minLength={8} autoComplete="off" autoCapitalize="none" spellCheck={false} className="input" placeholder="At least 8 characters" />
        </div>
        <SubmitButton className="btn" doneLabel="Added">Add guest</SubmitButton>
      </form>

      {guests.map((g) => (
        <div key={g.id} className="card flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-white">{g.name} <span className="muted">· {g.subTeam}</span></p>
            <p className="muted break-all">{g.username} · {g.active ? "Active" : "Turned off"} · added {fmtDate(g.createdAt)}</p>
          </div>
          <form action={resetGuestPassword} className="flex items-center gap-2">
            <input type="hidden" name="id" value={g.id} />
            <input name="password" required minLength={8} autoComplete="off" autoCapitalize="none" spellCheck={false} className="input w-44" placeholder="New password" aria-label={`New password for ${g.username}`} />
            <SubmitButton className="btn-secondary">Set password</SubmitButton>
          </form>
          <form action={setGuestOn}>
            <input type="hidden" name="id" value={g.id} />
            <input type="hidden" name="on" value={g.active ? "0" : "1"} />
            <SubmitButton className={`btn-secondary ${g.active ? "text-rose-200" : ""}`}>{g.active ? "Turn off" : "Turn back on"}</SubmitButton>
          </form>
        </div>
      ))}
      {guests.length === 0 ? <p className="muted">No guests yet.</p> : null}
    </section>
  );
}
