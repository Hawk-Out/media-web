import type { SarShoot, SarUpdate } from "@prisma/client";
import { fmtDateTime } from "@/lib/dates";
import { sarStatusLabel, sarStatusTone } from "@/lib/sar";

/** A sub-team or status colour used as text. Light mode (app/globals.css) darkens it so yellow and teal stay readable. */
const toneText = (tone: string) => `color-mix(in srgb, ${tone} var(--tone-text, 100%), #000)`;

/** A small coloured pill (sub-team or status). */
export function Chip({ text, tone }: { text: string; tone: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ background: `color-mix(in srgb, ${tone} 18%, transparent)`, color: toneText(tone), boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tone} 45%, transparent)` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: tone }} />{text}
    </span>
  );
}

type Step = Pick<SarUpdate, "id" | "kind" | "fromStatus" | "status" | "note" | "byName" | "createdAt">;

/** The shoot's steps, oldest first. Shoots added before the timeline existed get their
 *  "added" step from the row itself. */
export function stepsFor(row: SarShoot, updates: SarUpdate[]): Step[] {
  const sorted = [...updates].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  if (sorted.some((u) => u.kind === "added")) return sorted;
  return [{ id: `${row.id}-added`, kind: "added", fromStatus: null, status: sorted[0]?.fromStatus ?? row.status, note: null, byName: row.createdByName, createdAt: row.createdAt }, ...sorted];
}

/** When the shoot was marked Done (the last step that moved it to Done). */
export function doneAt(steps: Step[]): Date | null {
  for (let i = steps.length - 1; i >= 0; i--) if (steps[i].status === "DONE" && steps[i].fromStatus !== "DONE" && steps[i].kind !== "note") return steps[i].createdAt;
  return null;
}

function stepText(s: Step) {
  if (s.kind === "added") return <>Added as <b className="font-semibold" style={{ color: toneText(sarStatusTone(s.status)) }}>{sarStatusLabel(s.status)}</b></>;
  if (s.kind === "status") return <>{s.fromStatus ? <>{sarStatusLabel(s.fromStatus)} → </> : null}<b className="font-semibold" style={{ color: toneText(sarStatusTone(s.status)) }}>{sarStatusLabel(s.status)}</b></>;
  if (s.kind === "edited") return <>Details edited</>;
  return <>Progress note</>;
}

/** The progress timeline. `newestFirst` for the list (latest at the top), oldest first for the report. */
export function SarTimeline({ steps, newestFirst = false, limit }: { steps: Step[]; newestFirst?: boolean; limit?: number }) {
  let list = newestFirst ? [...steps].reverse() : steps;
  const hidden = limit && list.length > limit ? list.length - limit : 0;
  if (limit) list = list.slice(0, limit);
  return (
    <div>
      <ol className="relative space-y-3 border-l border-white/10 pl-5">
        {list.map((s) => (
          <li key={s.id} className="relative">
            <span aria-hidden className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full ring-4 ring-(--surface)" style={{ background: s.kind === "edited" || s.kind === "note" ? "#64748b" : sarStatusTone(s.status) }} />
            <p className="text-sm text-slate-200">{stepText(s)}</p>
            {s.note ? <p className="mt-0.5 text-sm whitespace-pre-line text-slate-400">{s.note}</p> : null}
            <p className="mt-0.5 text-xs text-slate-500">{s.byName} · {fmtDateTime(s.createdAt)}</p>
          </li>
        ))}
      </ol>
      {hidden ? <p className="mt-2 pl-5 text-xs text-slate-500">+ {hidden} earlier step{hidden > 1 ? "s" : ""} in the report</p> : null}
    </div>
  );
}
