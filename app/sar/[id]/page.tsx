import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireSarViewer } from "@/lib/auth";
import { fmtDate, fmtDateTime } from "@/lib/dates";
import { sarStatusLabel, sarStatusTone, sarTeamTone } from "@/lib/sar";
import FootageLink from "@/components/FootageLink";
import Flash from "@/components/Flash";
import SubmitButton from "@/components/SubmitButton";
import { deleteSarShoot } from "@/app/actions/sar";
import { Chip, SarTimeline, doneAt, stepsFor } from "@/components/SarBits";

export const metadata = { title: "SAR report" };

/** The report for one SAR shoot: every detail, where the footage is, and the whole progress
 *  timeline from added to done. Opened from History on the SAR page (and from the calendar). */
export default async function SarReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await requireSarViewer();
  const { id } = await params;
  const sp = await searchParams;
  const r = await db.sarShoot.findUnique({ where: { id }, include: { updates: true } });
  if (!r) notFound();

  const steps = stepsFor(r, r.updates);
  const finished = r.status === "DONE" ? doneAt(steps) ?? r.updatedAt : null;
  const days = finished ? Math.max(0, Math.round((finished.getTime() - r.createdAt.getTime()) / 86_400_000)) : null;
  const span = days ?? Math.max(0, Math.round((Date.now() - r.createdAt.getTime()) / 86_400_000));
  const notes = steps.filter((s) => s.note).length;
  const people = [...new Set(steps.map((s) => s.byName))];

  const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div>
      <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-200">{children}</dd>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={r.status === "DONE" ? "/sar#sar-" + r.id : `/sar?open=${r.id}#sar-${r.id}`} className="text-sm text-slate-400 transition hover:text-white">← SAR shoots</Link>
        <div className="flex gap-2">
          <Link href={`/sar?edit=${r.id}#sar-form`} className="btn-secondary">Edit</Link>
          {viewer.perms.manage ? (
            <form action={deleteSarShoot}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="back" value="list" />
              <SubmitButton className="btn-secondary text-rose-300 hover:text-rose-200" doneLabel="Deleted" confirmText={`Delete the SAR shoot "${r.topic}" and its whole progress history? This can't be undone.`}>Delete</SubmitButton>
            </form>
          ) : null}
        </div>
      </div>

      <Flash ok={sp.saved ? "Shoot saved." : null} />

      <header className="card space-y-3" style={{ borderLeft: `3px solid ${sarTeamTone(r.subTeam)}` }}>
        <p className="text-xs font-semibold tracking-widest text-mars-300 uppercase">{r.status === "DONE" ? "SAR report" : "SAR progress report"}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Chip text={r.subTeam} tone={sarTeamTone(r.subTeam)} />
          <Chip text={sarStatusLabel(r.status)} tone={sarStatusTone(r.status)} />
        </div>
        <h1 className="h1">{r.topic}</h1>
        <p className="text-slate-400">{fmtDateTime(r.date)}{r.place ? ` · ${r.place}` : ""}</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card">
          <p className="muted">{finished ? "Done on" : "Status"}</p>
          <p className="font-display text-xl font-semibold text-white">{finished ? fmtDate(finished) : sarStatusLabel(r.status)}</p>
        </div>
        <div className="card">
          <p className="muted">{finished ? "Added to done" : "Open for"}</p>
          <p className="font-display text-xl font-semibold text-white tabular-nums">
            {span} day{span === 1 ? "" : "s"}
          </p>
        </div>
        <div className="card">
          <p className="muted">Updates</p>
          <p className="font-display text-xl font-semibold text-white tabular-nums">{steps.length}<span className="text-sm font-normal text-slate-500"> · {notes} note{notes === 1 ? "" : "s"}</span></p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className="card space-y-4">
          <h2 className="h2">Details</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Fact label="Test / shoot date">{fmtDateTime(r.date)}</Fact>
            <Fact label="Sub-team">{r.subTeam}</Fact>
            <Fact label="Place">{r.place || <span className="text-slate-500">Not set</span>}</Fact>
            <Fact label="Crew">{r.crew || <span className="text-slate-500">Not set</span>}</Fact>
            <Fact label="Added by">{r.createdByName}, {fmtDate(r.createdAt)}</Fact>
            <Fact label="Worked on by">{people.join(", ")}</Fact>
          </dl>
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
        </section>

        <section className="card space-y-4">
          <h2 className="h2">Progress, start to finish</h2>
          <SarTimeline steps={steps} />
        </section>
      </div>
    </div>
  );
}
