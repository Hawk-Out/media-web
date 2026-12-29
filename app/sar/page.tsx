import Link from "next/link";
import type { SarShoot } from "@prisma/client";
import { db } from "@/lib/db";
import { requireSarViewer } from "@/lib/auth";
import { fmtDate, fmtDateTime, fmtTime, toLocalInput } from "@/lib/dates";
import { env } from "@/lib/env";
import { SAR_STATUSES, SAR_SUB_TEAMS, sarStatusLabel, sarStatusTone, sarTeamTone } from "@/lib/sar";
import { addSarShoot, deleteSarShoot, setSarStatus, updateSarShoot } from "@/app/actions/sar";
import Flash from "@/components/Flash";
import FootageLink from "@/components/FootageLink";
import SubmitButton from "@/components/SubmitButton";
import CrewField, { type CrewGroup } from "@/components/CrewField";
import { TAGS } from "@/lib/labels";
import { Chip, SarTimeline, doneAt, stepsFor } from "@/components/SarBits";

export const metadata = { title: "SAR shoots" };

const ERRORS: Record<string, string> = {
  date: "Please pick the test or shoot date and time.",
  team: "Please pick the sub-team.",
  topic: "Please say what you'll film.",
  link: "That link doesn't look right. Paste the full Drive link, starting with https://",
  gone: "That shoot was deleted.",
};

const monthTitle = (d: Date) => new Intl.DateTimeFormat("en-BD", { timeZone: env.timeZone, month: "long", year: "numeric" }).format(d);
const dayTitle = (d: Date) => new Intl.DateTimeFormat("en-BD", { timeZone: env.timeZone, weekday: "short", day: "numeric", month: "short" }).format(d);

function ShootFields({ s, crew }: { s?: SarShoot; crew: CrewGroup[] }) {
  const teams = SAR_SUB_TEAMS.map((t) => t.name as string);
  if (s && !teams.includes(s.subTeam)) teams.push(s.subTeam); // a sub-team that has since been renamed
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {s ? <input type="hidden" name="id" value={s.id} /> : null}
      <div>
        <label className="label" htmlFor="sar-date">Test / shoot date</label>
        <input id="sar-date" name="date" type="datetime-local" required defaultValue={toLocalInput(s?.date)} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="sar-team">Sub-team</label>
        <select id="sar-team" name="subTeam" required defaultValue={s?.subTeam ?? ""} className="input">
          <option value="" disabled>Pick a sub-team</option>
          {teams.map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="sar-status">Status</label>
        <select id="sar-status" name="status" defaultValue={s?.status ?? "PLANNED"} className="input">
          {SAR_STATUSES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="sar-topic">What we&apos;ll film</label>
        <input id="sar-topic" name="topic" required maxLength={200} defaultValue={s?.topic} className="input" placeholder="e.g. Waypoint navigation run, drone + ground camera" />
      </div>
      <div>
        <label className="label" htmlFor="sar-place">Place</label>
        <input id="sar-place" name="place" maxLength={120} defaultValue={s?.place ?? ""} className="input" placeholder="e.g. UIU field" />
      </div>
      <div className="sm:col-span-2 lg:col-span-3">
        <label className="label" htmlFor="sar-crew">Who&apos;s on it</label>
        <CrewField key={s?.id ?? "new"} id="sar-crew" defaultValue={s?.crew ?? ""} groups={crew} />
      </div>
      <div className="sm:col-span-2 lg:col-span-3">
        <label className="label" htmlFor="sar-footage">Footage location</label>
        <input id="sar-footage" name="footage" maxLength={500} defaultValue={s?.footage ?? ""} className="input font-mono" placeholder="D:\UMRT\SAR\Autonomous\06 Jan   or   https://drive.google.com/…" />
        <p className="mt-1 text-xs text-slate-500">Paste the folder path on your PC, or a Google Drive link. Links get an Open button; folder paths get a Copy button.</p>
      </div>
      <div className="sm:col-span-2 lg:col-span-3">
        <label className="label" htmlFor="sar-notes">Notes</label>
        <textarea id="sar-notes" name="notes" rows={2} maxLength={2000} defaultValue={s?.notes ?? ""} className="input" placeholder="Shot list, gear to bring, anything the editor should know" />
      </div>
    </div>
  );
}

export default async function SarPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await requireSarViewer();
  const sp = await searchParams;
  const team = sp.team && sp.team.length <= 60 ? sp.team : undefined;
  const status = SAR_STATUSES.some((s) => s.value === sp.status) ? sp.status : undefined;
  const [all, editing, team_] = await Promise.all([
    db.sarShoot.findMany({ orderBy: { date: "asc" }, include: { updates: true } }),
    sp.edit ? db.sarShoot.findUnique({ where: { id: sp.edit } }) : Promise.resolve(null),
    // Names for "Who's on it" (names only, nothing else about them).
    db.user.findMany({ where: { status: "APPROVED", name: { not: null } }, select: { name: true, tag: true }, orderBy: { name: "asc" } }),
  ]);
  const crew: CrewGroup[] = TAGS.map((t) => ({ label: t.label + "s", names: [...new Set(team_.filter((u) => u.tag === t.value && u.name?.trim()).map((u) => u.name!.trim()))] })).filter((g) => g.names.length);
  const matching = all.filter((r) => (!team || r.subTeam === team) && (!status || r.status === status));
  // Done shoots leave the list and go to History (newest first), where each opens its report.
  const rows = matching.filter((r) => r.status !== "DONE");
  const history = matching.filter((r) => r.status === "DONE").sort((a, b) => b.date.getTime() - a.date.getTime());
  const error = sp.error ? ERRORS[sp.error] ?? "Couldn't save that shoot." : null;
  const formOpen = !!sp.add || !!editing || (!!sp.error && !sp.edit);

  // Group by month for the list.
  const groups: { title: string; items: typeof rows }[] = [];
  for (const r of rows) {
    const t = monthTitle(r.date);
    const g = groups.at(-1);
    if (g && g.title === t) g.items.push(r);
    else groups.push({ title: t, items: [r] });
  }
  const filterHref = (q: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const t = "team" in q ? q.team : team;
    const s = "status" in q ? q.status : status;
    if (t) p.set("team", t);
    if (s) p.set("status", s);
    const str = p.toString();
    return `/sar${str ? `?${str}` : ""}`;
  };
  const saved = all.filter((r) => r.footage).length;
  const exportQuery = (() => { const p = new URLSearchParams(); if (team) p.set("team", team); if (status) p.set("status", status); const q = p.toString(); return q ? `?${q}` : ""; })();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h1">SAR shoots</h1>
          <p className="muted mt-1 max-w-xl">System Analysis and Review videos for the rover. Track each test we film, which sub-team it covers, who&apos;s on it and where the footage is saved.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/export/sar${exportQuery}`} className="btn-secondary" download title={team || status ? "Downloads the shoots that match the filters below" : "Downloads every shoot"}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>
            {team || status ? "Download filtered (Excel)" : "Download Excel"}
          </a>
          <Link href="/sar?add=1#sar-form" className="btn">Add a shoot</Link>
        </div>
      </div>

      <Flash error={error} ok={sp.saved ? "Shoot saved." : sp.deleted ? "Shoot deleted." : null} />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card"><p className="muted">Shoots</p><p className="font-display text-3xl font-semibold text-white tabular-nums">{all.length}</p></div>
        <div className="card"><p className="muted">Done</p><p className="font-display text-3xl font-semibold text-white tabular-nums">{all.filter((r) => r.status === "DONE").length}</p></div>
        <div className="card"><p className="muted">Footage location saved</p><p className="font-display text-3xl font-semibold text-white tabular-nums">{saved}<span className="text-base text-slate-500"> / {all.length}</span></p></div>
      </div>

      {/* Add or edit */}
      {editing ? (
        <section id="sar-form" className="card scroll-mt-24 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="h2">Edit shoot</h2>
            <Link href={`/sar#sar-${editing.id}`} className="btn-secondary">Cancel</Link>
          </div>
          <form action={updateSarShoot} className="space-y-4">
            <ShootFields s={editing} crew={crew} />
            <SubmitButton className="btn px-6" doneLabel="Saved">Save changes</SubmitButton>
          </form>
        </section>
      ) : (
        <details id="sar-form" open={formOpen} className="card sar-details scroll-mt-24">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
            <span className="h2">Add a shoot</span>
            <span className="sar-plus text-slate-400" aria-hidden>＋</span>
          </summary>
          <form action={addSarShoot} className="mt-4 space-y-4">
            <ShootFields crew={crew} />
            <SubmitButton className="btn px-6" doneLabel="Saved">Add shoot</SubmitButton>
          </form>
        </details>
      )}

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2" aria-label="Filter by sub-team">
          <Link href={filterHref({ team: undefined })} className={`badge ${!team ? "ring-1 ring-mars-400/60 text-white" : ""}`}>All sub-teams</Link>
          {SAR_SUB_TEAMS.map((t) => {
            const n = all.filter((r) => r.subTeam === t.name).length;
            return (
              <Link key={t.name} href={filterHref({ team: t.name })} className={`badge flex items-center gap-1.5 ${team === t.name ? "text-white ring-1 ring-white/50" : ""}`}>
                <span className="h-2 w-2 rounded-full" style={{ background: t.tone }} />{t.name}<span className="text-slate-500 tabular-nums">{n}</span>
              </Link>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Filter by status">
          <Link href={filterHref({ status: undefined })} className={`badge ${!status ? "ring-1 ring-mars-400/60 text-white" : ""}`}>Any status</Link>
          {SAR_STATUSES.map((s) => (
            <Link key={s.value} href={filterHref({ status: s.value })} className={`badge flex items-center gap-1.5 ${status === s.value ? "text-white ring-1 ring-white/50" : ""}`}>
              <span className="h-2 w-2 rounded-full" style={{ background: s.tone }} />{s.label}
            </Link>
          ))}
        </div>
      </div>

      {/* The list: shoots still in progress. Each card shows the summary; the arrow opens the
          footage location, notes, progress timeline and the update form. */}
      {groups.length ? groups.map((g) => (
        <section key={g.title} className="space-y-3">
          <h2 className="font-display text-sm font-semibold tracking-widest text-mars-300 uppercase">{g.title}</h2>
          <ul className="space-y-3">
            {g.items.map((r) => {
              const steps = stepsFor(r, r.updates);
              const last = steps.at(-1);
              return (
                <li key={r.id} id={`sar-${r.id}`} className="scroll-mt-24">
                  <details open={sp.open === r.id} className="card sar-card group/sar p-0" style={{ borderLeft: `3px solid ${sarTeamTone(r.subTeam)}` }}>
                    <summary className="flex cursor-pointer list-none flex-wrap items-start gap-3 p-4 sm:p-5">
                      <div className="w-24 shrink-0">
                        <p className="font-display text-sm font-semibold text-white">{dayTitle(r.date)}</p>
                        <p className="text-xs text-slate-400">{fmtTime(r.date)}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Chip text={r.subTeam} tone={sarTeamTone(r.subTeam)} />
                          <Chip text={sarStatusLabel(r.status)} tone={sarStatusTone(r.status)} />
                        </div>
                        <p className="mt-2 font-medium text-white">{r.topic}</p>
                        <p className="mt-1 text-sm text-slate-400">
                          {[r.place, r.crew ? `Crew: ${r.crew}` : null].filter(Boolean).join(" · ") || "No place or crew yet"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Link href={`/sar?edit=${r.id}#sar-form`} className="btn-secondary">Edit</Link>
                        <span className="sar-chevron grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-slate-400 transition group-hover/sar:text-white" aria-hidden>
                          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                        </span>
                        <span className="sr-only">Show progress and footage</span>
                      </div>
                    </summary>

                    <div className="sar-body space-y-4 border-t border-white/10 p-4 sm:p-5">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="space-y-3">
                          <div>
                            <p className="label">Footage location</p>
                            <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2"><FootageLink value={r.footage} /></div>
                          </div>
                          {r.notes ? (
                            <div>
                              <p className="label">Notes</p>
                              <p className="text-sm whitespace-pre-line text-slate-300">{r.notes}</p>
                            </div>
                          ) : null}
                        </div>
                        <div>
                          <p className="label">Progress</p>
                          <SarTimeline steps={steps} newestFirst limit={4} />
                        </div>
                      </div>

                      <form action={setSarStatus} className="grid gap-2 border-t border-white/10 pt-4 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                        <input type="hidden" name="id" value={r.id} />
                        <label className="sr-only" htmlFor={`st-${r.id}`}>Status</label>
                        <select id={`st-${r.id}`} name="status" defaultValue={r.status} className="input sm:w-44">
                          {SAR_STATUSES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                        </select>
                        <label className="sr-only" htmlFor={`note-${r.id}`}>Progress note</label>
                        <input id={`note-${r.id}`} name="note" maxLength={500} className="input" placeholder="What's new? e.g. First cut done, on Drive for review (optional)" />
                        <SubmitButton className="btn-secondary" doneLabel="Updated">Update</SubmitButton>
                      </form>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs text-slate-500">
                          Added by {r.createdByName}{last && last.kind !== "added" ? ` · last update by ${last.byName}, ${fmtDateTime(last.createdAt)}` : ""}
                        </p>
                        <div className="flex gap-2">
                          <Link href={`/sar/${r.id}`} className="btn-secondary">Full report</Link>
                          {viewer.perms.manage ? (
                            <form action={deleteSarShoot}>
                              <input type="hidden" name="id" value={r.id} />
                              <SubmitButton className="btn-secondary text-rose-300 hover:text-rose-200" doneLabel="Deleted" confirmText={`Delete the SAR shoot "${r.topic}" and its whole progress history? This can't be undone.`}>Delete</SubmitButton>
                            </form>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      )) : (
        <div className="card text-center">
          <p className="text-slate-300">{history.length && !all.some((r) => r.status !== "DONE") ? "Every shoot is done. They're in the history below." : all.length ? "No shoots in progress match these filters." : "No SAR shoots yet."}</p>
          {all.length ? (team || status ? <Link href="/sar" className="btn-secondary mt-3">Clear filters</Link> : null) : <Link href="/sar?add=1#sar-form" className="btn-secondary mt-3">Add the first shoot</Link>}
        </div>
      )}

      {/* History: done shoots. Each opens its report (details, footage and the whole timeline). */}
      {history.length ? (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="h2">History</h2>
            <p className="muted">{history.length} done · newest first</p>
          </div>
          <ul className="card divide-y divide-white/10 p-0">
            {history.map((r) => {
              const finished = doneAt(stepsFor(r, r.updates)) ?? r.updatedAt;
              return (
                <li key={r.id} id={`sar-${r.id}`} className="flex scroll-mt-24 items-center gap-2 pr-3 sm:pr-4">
                  <Link href={`/sar/${r.id}`} className="group flex min-w-0 flex-1 flex-wrap items-center gap-3 px-4 py-3 transition hover:bg-white/[0.04] sm:px-5">
                    <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: sarTeamTone(r.subTeam) }} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-white">{r.topic}</p>
                      <p className="text-xs text-slate-400">{r.subTeam} · shot {fmtDate(r.date)} · done {fmtDate(finished)}</p>
                    </div>
                    <Chip text="Done" tone={sarStatusTone("DONE")} />
                    <span className="text-sm text-slate-400 transition group-hover:text-white">Report →</span>
                  </Link>
                  {viewer.perms.manage ? (
                    <form action={deleteSarShoot} className="shrink-0">
                      <input type="hidden" name="id" value={r.id} />
                      <SubmitButton className="btn-secondary px-3 py-1.5 text-xs text-rose-300 hover:text-rose-200" doneLabel="Deleted" confirmText={`Delete the SAR shoot "${r.topic}" and its whole progress history? This can't be undone.`}>Delete</SubmitButton>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
