import { db } from "@/lib/db";
import { requireViewer } from "@/lib/auth";
import { COMPLAINT_CATEGORIES } from "@/lib/labels";
import { fmtDate } from "@/lib/dates";
import { deleteComplaint, sendComplaint, setComplaintResolved } from "@/app/actions/complaints";
import Flash from "@/components/Flash";
import SubmitButton from "@/components/SubmitButton";

type Row = {
  id: string;
  category: string;
  body: string;
  createdOn: Date;
  resolved: boolean;
  events: { id: string; action: string; note: string | null; byName: string; createdAt: Date }[];
};

export default async function ComplaintsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const events = { select: { id: true, action: true, note: true, byName: true, createdAt: true }, orderBy: { createdAt: "asc" as const } };
  const base = { id: true, category: true, body: true, createdOn: true, resolved: true, events };
  // Complaints hold no sender at all, so there's nothing to hide from anyone.
  const complaints: Row[] = viewer.perms.readComplaints
    ? await db.complaint.findMany({ select: base, orderBy: [{ resolved: "asc" }, { createdOn: "desc" }] })
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Complaints</h1>
        <p className="muted">{viewer.perms.admin ? "Complaints from the team. Nobody's name is saved with them, so you see what was written, never who wrote it." : "Team leads and the admin read complaints and sort them out."}</p>
      </div>
      <Flash error={sp.error ? "Please write a little more." : null} ok={sp.sent ? "Sent anonymously. Thank you." : sp.saved ? "Saved." : null} />

      {/* The admin only receives complaints, so the admin gets no send form. */}
      {viewer.perms.admin ? null : (
      <section className="card space-y-3">
        <h2 className="h2">Send a complaint</h2>
        <form action={sendComplaint} className="space-y-3">
          <div>
            <label className="label" htmlFor="category">About</label>
            <select id="category" name="category" className="input max-w-xs">
              {COMPLAINT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="body">What happened</label>
            <textarea id="body" name="body" required rows={5} maxLength={5000} className="input" />
          </div>
          <p className="muted">Your name isn&apos;t saved with it, so nobody, not even the admin, can see who sent it. In a small team people may still guess from what you write.</p>
          <button className="btn">Send anonymously</button>
        </form>
      </section>
      )}

      {viewer.perms.readComplaints ? (
        <section className="card">
          <h2 className="h2 mb-2">Received</h2>
          {complaints.length === 0 ? <p className="muted">No complaints.</p> : (
            <ul className="divide-y divide-white/5">
              {complaints.map((c) => (
                <li key={c.id} className={`space-y-2 py-4 ${c.resolved ? "opacity-70" : ""}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge">{c.category}</span>
                    <span className="muted">{fmtDate(c.createdOn)}</span>
                    {c.resolved ? <span className="badge border-emerald-400/30 bg-emerald-500/15 text-emerald-200">Resolved</span> : <span className="badge border-amber-400/30 bg-amber-500/15 text-amber-200">Open</span>}
                    {viewer.perms.admin ? (
                      <form action={deleteComplaint} className="ml-auto"><input type="hidden" name="id" value={c.id} /><SubmitButton className="text-sm text-rose-300 underline hover:text-rose-200" doneLabel="Deleted" confirmText="Delete this complaint? This can't be undone.">Delete</SubmitButton></form>
                    ) : null}
                  </div>
                  <p className="whitespace-pre-wrap text-sm">{c.body}</p>
                  <form action={setComplaintResolved} className="flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="resolved" value={c.resolved ? "false" : "true"} />
                    <input name="note" maxLength={2000} placeholder={c.resolved ? "Why reopen? (optional)" : "What was done? (optional)"} className="input max-w-md" aria-label="Note" />
                    <SubmitButton className="btn-secondary">{c.resolved ? "Reopen" : "Mark resolved"}</SubmitButton>
                  </form>
                  {c.events.length ? (
                    <ol className="space-y-0.5 border-l border-white/10 pl-3 text-xs text-slate-400">
                      {c.events.map((e) => (
                        <li key={e.id}>{fmtDate(e.createdAt)} · {e.byName} {e.action}{e.note ? `: ${e.note}` : ""}</li>
                      ))}
                    </ol>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
