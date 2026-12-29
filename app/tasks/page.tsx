import { db } from "@/lib/db";
import { requireViewer } from "@/lib/auth";
import { TASK_ORDER, TASK_STATUS, isFinished, tagLabel, taskStatusLabel, taskStatusTone } from "@/lib/labels";
import { fmtDate, localDayKey } from "@/lib/dates";
import { assignTask, deleteTask, editTask, pickUpTask, reviewTask, startTask, submitTask } from "@/app/actions/tasks";
import Flash from "@/components/Flash";
import type { Task, TaskEvent, User } from "@prisma/client";
import SubmitButton from "@/components/SubmitButton";

/**
 * Tasks.
 * - Everyone starts and submits the tasks given to them, with a report or a link, and resubmits after feedback.
 * - Members (not associate members or interns) also see open tasks and can pick them up.
 * - Team leads, members and the admin give tasks, post open ones, see all tasks and edit them.
 *   Leads and members give and edit tasks for members, associate members and interns only.
 * - Team leads and the admin review submitted work.
 * - Only the admin deletes.
 */

type Row = Task & { assignee?: User | null; events: TaskEvent[] };

const byOrder = (a: Row, b: Row) =>
  TASK_ORDER.indexOf(a.status) - TASK_ORDER.indexOf(b.status) ||
  (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity);

function StatusChip({ s }: { s: Task["status"] }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${taskStatusTone(s)}`}>{taskStatusLabel(s)}</span>;
}

/** The coloured left edge of a task card, by status. */
const EDGE: Record<Task["status"], string> = {
  TODO: "border-l-slate-400/60",
  IN_PROGRESS: "border-l-sky-400",
  SUBMITTED_FOR_REVIEW: "border-l-amber-400",
  CHANGES_REQUESTED: "border-l-rose-400",
  COMPLETED: "border-l-emerald-400/70",
  DONE: "border-l-emerald-400/70",
};
const CARD = "rounded-2xl border border-l-4 border-white/10 bg-white/[0.03] p-4 transition-colors hover:bg-white/[0.05]";
const LIST = "mt-3 space-y-3";

/** "due Dec 31, 2026", in red once the day has passed and the task isn't finished. */
function Due({ t }: { t: Pick<Task, "dueDate" | "status"> }) {
  if (!t.dueDate) return null;
  const late = !isFinished(t.status) && localDayKey(t.dueDate) < localDayKey(new Date());
  return <span className={late ? "font-medium text-rose-300" : ""}>{late ? "Overdue · " : "Due "}{fmtDate(t.dueDate)}</span>;
}

function Meta({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-slate-400 sm:gap-x-2 sm:[&>*:not(:first-child)]:before:mr-2 sm:[&>*:not(:first-child)]:before:text-slate-600 sm:[&>*:not(:first-child)]:before:content-['·']">{children}</p>;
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

type Person = Pick<User, "id" | "name" | "email" | "tag">;

/** Edit a task: title, details and due date; who it is for only until it is started. */
function EditTask({ t, people }: { t: Row; people: Person[] }) {
  const canMove = t.status === "TODO";
  // Keep the current person in the list even if they aren't someone this viewer could pick.
  const list = t.assignee && !people.some((p) => p.id === t.assignee!.id) ? [t.assignee, ...people] : people;
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm text-slate-400 underline select-none hover:text-slate-200">Edit</summary>
      <form action={editTask} className="mt-2 grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-black/20 p-3 md:grid-cols-2">
        <input type="hidden" name="id" value={t.id} />
        <div className="md:col-span-2">
          <label className="label" htmlFor={`title-${t.id}`}>Task</label>
          <input id={`title-${t.id}`} name="title" required maxLength={200} defaultValue={t.title} className="input" />
        </div>
        <div>
          <label className="label" htmlFor={`for-${t.id}`}>For</label>
          <select id={`for-${t.id}`} name="assigneeId" defaultValue={t.assigneeId ?? "__open__"} disabled={!canMove} className="input">
            <option value="__open__">Open task (members can pick it up)</option>
            {list.map((p) => <option key={p.id} value={p.id}>{p.name || p.email} ({tagLabel(p.tag)})</option>)}
          </select>
          {!canMove ? <p className="muted mt-1">The person can only change before the task is started.</p> : null}
        </div>
        <div>
          <label className="label" htmlFor={`due-${t.id}`}>Due date</label>
          <input id={`due-${t.id}`} name="dueDate" type="date" defaultValue={t.dueDate ? localDayKey(t.dueDate) : ""} className="input" />
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor={`details-${t.id}`}>Details</label>
          <textarea id={`details-${t.id}`} name="details" rows={3} maxLength={5000} defaultValue={t.details ?? ""} className="input" />
        </div>
        <div><SubmitButton className="btn">Save changes</SubmitButton></div>
      </form>
    </details>
  );
}

function TaskCard({ t, mine, canReview, canDelete, editPeople }: { t: Row; mine: boolean; canReview: boolean; canDelete: boolean; editPeople?: Person[] | null }) {
  const canSubmit = mine && ["TODO", "IN_PROGRESS", "CHANGES_REQUESTED"].includes(t.status);
  return (
    <li className={`${CARD} ${EDGE[t.status]}`}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className={`text-base font-semibold ${isFinished(t.status) ? "text-slate-400" : ""}`}>{t.title}</p>
            <StatusChip s={t.status} />
          </div>
          <Meta>
            {t.assignee ? <span>For <span className="text-slate-200">{t.assignee.name || t.assignee.email}</span></span> : t.assigneeId === null ? <span>Open task</span> : null}
            <span>From {t.assignedBy}</span>
            <Due t={t} />
          </Meta>
          {t.details ? <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{t.details}</p> : null}
        </div>
        {mine && (t.status === "TODO" || t.status === "CHANGES_REQUESTED") ? (
          <form action={startTask}><input type="hidden" name="id" value={t.id} /><SubmitButton className="btn-secondary">Start</SubmitButton></form>
        ) : null}
        {canDelete ? (
          <form action={deleteTask}><input type="hidden" name="id" value={t.id} /><SubmitButton className="btn-secondary text-rose-300 hover:text-rose-200" doneLabel="Deleted" confirmText={`Delete the task "${t.title}"? This can't be undone.`}>Delete</SubmitButton></form>
        ) : null}
      </div>
      {editPeople ? <EditTask t={t} people={editPeople} /> : null}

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
  edited: "Task saved.",
};
const ERR: Record<string, string> = {
  taken: "Someone else picked that task up first.",
  missing: "Please pick a person (or Open task) and write a title.",
  leadtarget: "Tasks can be given to members, associate members and interns (only the admin gives tasks to team leads).",
  self: "You can't give a task to yourself. Ask a team lead or another member.",
  ownedit: "You can't edit a task that's given to you. Ask whoever gave it to you.",
  leadedit: "Only the admin can edit a task that's for a team lead.",
  locked: "The person can only change before the task is started.",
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
  const give = viewer.perms.giveTasks;
  const [mine, open, all, people] = await Promise.all([
    me ? db.task.findMany({ where: { assigneeId: me }, include: { events: true } }) : Promise.resolve([]),
    viewer.perms.pickUpTasks
      ? db.task.findMany({ where: { assigneeId: null, status: "TODO" }, include: { events: true }, orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }] })
      : Promise.resolve([]),
    give ? db.task.findMany({ include: { assignee: true, events: true }, take: 300, orderBy: { createdAt: "desc" } }) : Promise.resolve([]),
    // Who this viewer may give tasks to: the admin anyone; leads and members the members,
    // associate members and interns, but not themselves.
    give
      ? db.user.findMany({
          where: { status: "APPROVED", ...(viewer.perms.admin ? {} : { tag: { in: ["MEMBER", "ASSOCIATE_MEMBER", "INTERN"] }, ...(me ? { NOT: { id: me } } : {}) }) },
          select: { id: true, name: true, email: true, tag: true },
          orderBy: [{ tag: "asc" }, { name: "asc" }],
        })
      : Promise.resolve([]),
  ]);
  // Who may edit a task (the server checks the same): the admin any; leads and members not one for a team lead or for themselves.
  const editFor = (t: Row) => (give && (viewer.perms.admin || (t.assignee?.tag !== "TEAM_LEAD" && t.assigneeId !== me)) ? people : null);
  const queue = manage ? (all as Row[]).filter((t) => t.status === "SUBMITTED_FOR_REVIEW" && t.assigneeId !== me) : [];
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
          {queue.length ? <ul className={LIST}>{queue.map((t) => <TaskCard key={t.id} t={t} mine={false} canReview canDelete={viewer.perms.admin} editPeople={editFor(t)} />)}</ul>
            : <p className="muted">Nothing to review right now.</p>}
        </section>
      ) : null}

      {viewer.kind === "user" ? (
        <section className="card">
          <h2 className="h2 mb-1">My tasks</h2>
          {mine.length ? <ul className={LIST}>{(mine as Row[]).sort(byOrder).map((t) => <TaskCard key={t.id} t={t} mine canReview={false} canDelete={false} />)}</ul> : <p className="muted">Nothing given to you.</p>}
          <p className="muted mt-2">Start a task, then submit it with a short report or a link. A team lead checks it and marks it completed, or asks for changes.</p>
        </section>
      ) : null}

      {viewer.perms.pickUpTasks && viewer.kind === "user" ? (
        <section className="card">
          <h2 className="h2 mb-1">Open tasks</h2>
          <p className="muted mb-2">Nobody has these yet. Pick one up and it moves to My tasks.</p>
          {open.length ? (
            <ul className={LIST}>
              {open.map((t) => (
                <li key={t.id} className={`${CARD} ${EDGE[t.status]} flex flex-wrap items-start gap-3`}>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-semibold">{t.title}</p>
                    <Meta><span>From {t.assignedBy}</span><Due t={t} /></Meta>
                    {t.details ? <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{t.details}</p> : null}
                  </div>
                  <form action={pickUpTask}><input type="hidden" name="id" value={t.id} /><SubmitButton className="btn">Pick up</SubmitButton></form>
                </li>
              ))}
            </ul>
          ) : <p className="muted">No open tasks right now.</p>}
        </section>
      ) : null}

      {give ? (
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="h2 flex items-center gap-2">All tasks {rest.length ? <span className="rounded-full bg-white/10 px-2 text-sm text-slate-200">{rest.length}</span> : null}</h2>
              <a href="/export/tasks" className="btn-secondary" download><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>Download Excel</a>
            </div>
            {rest.length ? <ul className={LIST}>{rest.map((t) => <TaskCard key={t.id} t={t} mine={t.assigneeId === me && me !== null} canReview={false} canDelete={viewer.perms.admin} editPeople={editFor(t)} />)}</ul> : <p className="muted">No other tasks.</p>}
            <p className="muted mt-3">Statuses: {TASK_STATUS.filter((s) => s.value !== "DONE").map((s) => s.label).join(", ")}. {manage ? "" : "Team leads review submitted work. "}Only the admin can delete tasks.</p>
          </section>
        </>
      ) : null}
    </div>
  );
}
