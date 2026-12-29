import { db } from "@/lib/db";
import { requireViewer } from "@/lib/auth";
import { TASK_ORDER, TASK_STATUS, isFinished, tagLabel, taskStatusLabel, taskStatusTone } from "@/lib/labels";
import { fmtDate } from "@/lib/dates";
import { assignTask, deleteTask, pickUpTask, reviewTask, startTask, submitTask } from "@/app/actions/tasks";
import Flash from "@/components/Flash";
import type { Task, TaskEvent, User } from "@prisma/client";
import SubmitButton from "@/components/SubmitButton";

/**
 * Tasks.
 * - Everyone starts and submits the tasks given to them, with a report or a link, and resubmits after feedback.
 * - Members (not associate members or interns) also see open tasks and can pick them up.
 * - Team leads and the admin give tasks, post open ones, see all tasks and review submitted work.
 * - Only the admin deletes.
 */

type Row = Task & { assignee?: User | null; events: TaskEvent[] };

const byOrder = (a: Row, b: Row) =>
  TASK_ORDER.indexOf(a.status) - TASK_ORDER.indexOf(b.status) ||
  (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity);

function StatusChip({ s }: { s: Task["status"] }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${taskStatusTone(s)}`}>{taskStatusLabel(s)}</span>;
}

function History({ events }: { events: TaskEvent[] }) {
  if (!events.length) return null;
  return (
    <details className="mt-2 text-xs text-slate-400">
      <summary className="cursor-pointer select-none hover:text-slate-200">History ({events.length})</summary>
      <ol className="mt-1 space-y-1 border-l border-white/10 pl-3">
        {[...events].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).map((e) => (
          <li key={e.id}>
            <span className="text-slate-300">{fmtDate(e.createdAt)}</span> · {e.byName} {e.kind}
            {e.note ? <span className="block whitespace-pre-wrap text-slate-400">“{e.note}”</span> : null}
            {e.link ? <a href={e.link} target="_blank" rel="noopener noreferrer nofollow" className="block break-all underline">{e.link}</a> : null}
          </li>
        ))}
      </ol>
    </details>
  );
}

function TaskCard({ t, mine, canReview, canDelete }: { t: Row; mine: boolean; canReview: boolean; canDelete: boolean }) {
  const canSubmit = mine && ["TODO", "IN_PROGRESS", "CHANGES_REQUESTED"].includes(t.status);
  return (
    <li className="border-b border-white/5 py-3 last:border-0">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className={`font-medium ${isFinished(t.status) ? "text-slate-400" : ""}`}>{t.title}</p>
            <StatusChip s={t.status} />
          </div>
          {t.details ? <p className="whitespace-pre-wrap text-sm text-slate-400">{t.details}</p> : null}
          <p className="muted">
            {t.assignee ? `For ${t.assignee.name || t.assignee.email} · ` : t.assigneeId === null ? "Open · " : ""}From {t.assignedBy}
            {t.dueDate ? ` · due ${fmtDate(t.dueDate)}` : ""}
          </p>
        </div>
        {mine && (t.status === "TODO" || t.status === "CHANGES_REQUESTED") ? (
          <form action={startTask}><input type="hidden" name="id" value={t.id} /><SubmitButton className="btn-secondary">Start</SubmitButton></form>
        ) : null}
        {canDelete ? (
          <form action={deleteTask}><input type="hidden" name="id" value={t.id} /><SubmitButton className="btn-secondary">Delete</SubmitButton></form>
        ) : null}
      </div>

      {t.reviewNote && t.status === "CHANGES_REQUESTED" ? (
        <p className="mt-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm whitespace-pre-wrap text-rose-100">Changes asked: {t.reviewNote}</p>
      ) : null}
      {(t.submission || t.submissionLink) && !canSubmit ? (
        <div className="mt-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm">
          <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">Latest submission</p>
          {t.submission ? <p className="whitespace-pre-wrap text-slate-200">{t.submission}</p> : null}
          {t.submissionLink ? <a href={t.submissionLink} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline">{t.submissionLink}</a> : null}
        </div>
      ) : null}

      {canSubmit ? (
        <form action={submitTask} className="mt-2 grid gap-2 md:grid-cols-[1fr_1fr_auto]">
          <input type="hidden" name="id" value={t.id} />
          <textarea name="report" rows={1} maxLength={5000} placeholder="What did you do? (short report)" className="input" aria-label="Report" />
          <input name="link" type="url" maxLength={1000} placeholder="Link to the work (optional)" className="input" aria-label="Link" />
          <SubmitButton className="btn">{t.status === "CHANGES_REQUESTED" ? "Resubmit" : "Submit for review"}</SubmitButton>
        </form>
      ) : null}

      {canReview && t.status === "SUBMITTED_FOR_REVIEW" ? (
        <form action={reviewTask} className="mt-2 grid gap-2 md:grid-cols-[1fr_auto_auto]">
          <input type="hidden" name="id" value={t.id} />
          <input name="note" maxLength={3000} placeholder="Feedback (needed when asking for changes)" className="input" aria-label="Feedback" />
          <SubmitButton name="decision" value="approve" className="btn">Approve</SubmitButton>
          <SubmitButton name="decision" value="changes" className="btn-secondary">Ask for changes</SubmitButton>
        </form>
      ) : null}
      <History events={t.events} />
    </li>
  );
}

const OK: Record<string, string> = {
  assigned: "Task given. They've been emailed.",
  open: "Open task posted. Members can pick it up.",
  picked: "It's yours now. You'll find it under My tasks.",
  submitted: "Sent for review.",
  approved: "Approved and marked completed.",
  changes: "Changes asked. They've been emailed your feedback.",
};
const ERR: Record<string, string> = {
  taken: "Someone else picked that task up first.",
  missing: "Please pick a person (or Open task) and write a title.",
  leadtarget: "Team leads give tasks to members, associate members and interns.",
  report: "Please write a short report or add a link.",
  link: "That link doesn't look right. Please paste the full address.",
  notyours: "Only the person on the task can submit it.",
  state: "That task has moved on already.",
  ownwork: "You can't review your own work.",
  feedback: "Please write what needs to change.",
};

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const me = viewer.kind === "user" ? viewer.user.id : null;
  const manage = viewer.perms.manage;
  const [mine, open, all, people] = await Promise.all([
    me ? db.task.findMany({ where: { assigneeId: me }, include: { events: true } }) : Promise.resolve([]),
    viewer.perms.pickUpTasks
      ? db.task.findMany({ where: { assigneeId: null, status: "TODO" }, include: { events: true }, orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }] })
      : Promise.resolve([]),
    manage ? db.task.findMany({ include: { assignee: true, events: true }, take: 300, orderBy: { createdAt: "desc" } }) : Promise.resolve([]),
    manage
      ? db.user.findMany({ where: { status: "APPROVED", ...(viewer.perms.admin ? {} : { tag: { in: ["MEMBER", "ASSOCIATE_MEMBER", "INTERN"] } }) }, orderBy: [{ tag: "asc" }, { name: "asc" }] })
      : Promise.resolve([]),
  ]);
  const queue = (all as Row[]).filter((t) => t.status === "SUBMITTED_FOR_REVIEW" && t.assigneeId !== me);
  const rest = (all as Row[]).filter((t) => !queue.includes(t)).sort(byOrder);
  const error = sp.error ? ERR[sp.error] ?? "That didn't work." : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">Tasks</h1>
        {viewer.perms.exportAll ? <a href="/export/workbook" className="btn-secondary"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 4h16v16H4zM4 9h16M4 14h16M10 4v16" /></svg>Excel workbook</a> : null}
      </div>
      <Flash error={error} ok={sp.ok ? OK[sp.ok] ?? null : null} />

      {manage ? (
        <section className="card border-amber-400/25!">
          <h2 className="h2 mb-1 flex items-center gap-2">Waiting for review {queue.length ? <span className="rounded-full bg-amber-500/25 px-2 text-sm text-amber-100">{queue.length}</span> : null}</h2>
          {queue.length ? <ul>{queue.map((t) => <TaskCard key={t.id} t={t} mine={false} canReview canDelete={viewer.perms.admin} />)}</ul>
            : <p className="muted">Nothing to review right now.</p>}
        </section>
      ) : null}

      {viewer.kind === "user" ? (
        <section className="card">
          <h2 className="h2 mb-1">My tasks</h2>
          {mine.length ? <ul>{(mine as Row[]).sort(byOrder).map((t) => <TaskCard key={t.id} t={t} mine canReview={false} canDelete={false} />)}</ul> : <p className="muted">Nothing given to you.</p>}
          <p className="muted mt-2">Start a task, then submit it with a short report or a link. A team lead checks it and marks it completed, or asks for changes.</p>
        </section>
      ) : null}

      {viewer.perms.pickUpTasks && viewer.kind === "user" ? (
        <section className="card">
          <h2 className="h2 mb-1">Open tasks</h2>
          <p className="muted mb-2">Nobody has these yet. Pick one up and it moves to My tasks.</p>
          {open.length ? (
            <ul>
              {open.map((t) => (
                <li key={t.id} className="flex flex-wrap items-start gap-3 border-b border-white/5 py-3 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{t.title}</p>
                    {t.details ? <p className="whitespace-pre-wrap text-sm text-slate-400">{t.details}</p> : null}
                    <p className="muted">From {t.assignedBy}{t.dueDate ? ` · due ${fmtDate(t.dueDate)}` : ""}</p>
                  </div>
                  <form action={pickUpTask}><input type="hidden" name="id" value={t.id} /><SubmitButton className="btn">Pick up</SubmitButton></form>
                </li>
              ))}
            </ul>
          ) : <p className="muted">No open tasks right now.</p>}
        </section>
      ) : null}

      {manage ? (
        <>
          <section className="card">
            <h2 className="h2 mb-3">Give a task</h2>
            <form action={assignTask} className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="label" htmlFor="assigneeId">Give to</label>
                <select id="assigneeId" name="assigneeId" required className="input" defaultValue="">
                  <option value="" disabled>Choose a person</option>
                  <option value="__open__">Open task (members can pick it up)</option>
                  {people.map((p) => <option key={p.id} value={p.id}>{p.name || p.email} ({tagLabel(p.tag)})</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="dueDate">Due date (optional)</label>
                <input id="dueDate" name="dueDate" type="date" className="input" />
              </div>
              <div className="md:col-span-2">
                <label className="label" htmlFor="title">Task</label>
                <input id="title" name="title" required maxLength={200} className="input" placeholder="e.g. Edit the reels shoot footage" />
              </div>
              <div className="md:col-span-2">
                <label className="label" htmlFor="details">Details</label>
                <textarea id="details" name="details" rows={3} maxLength={5000} className="input" />
              </div>
              <div><button className="btn">Save task</button></div>
            </form>
          </section>
          <section className="card">
            <h2 className="h2 mb-1">All tasks</h2>
            {rest.length ? <ul>{rest.map((t) => <TaskCard key={t.id} t={t} mine={t.assigneeId === me && me !== null} canReview={false} canDelete={viewer.perms.admin} />)}</ul> : <p className="muted">No other tasks.</p>}
            <p className="muted mt-2">Statuses: {TASK_STATUS.filter((s) => s.value !== "DONE").map((s) => s.label).join(", ")}. Only the admin can delete tasks.</p>
          </section>
        </>
      ) : null}
    </div>
  );
}
