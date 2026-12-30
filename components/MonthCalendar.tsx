import Link from "next/link";
import type { Event, SarShoot } from "@prisma/client";
import { sarStatusLabel } from "@/lib/sar";
import { KIND_STYLE, eventKind } from "@/lib/labels";
import { fmtTime, localDayKey } from "@/lib/dates";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n: number) => String(n).padStart(2, "0");

/** Every day the month grid shows, Monday first: the month itself plus the days of the months
 *  before and after that fill the first and last weeks. Keys are YYYY-MM-DD in the team's zone. */
export function monthGrid(year: number, month: number) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const total = Math.ceil((lead + daysInMonth) / 7) * 7;
  return Array.from({ length: total }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1, 1 - lead + i));
    return { key: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, day: d.getUTCDate(), inMonth: i >= lead && i < lead + daysInMonth };
  });
}

/**
 * A month grid. `year` and `month` (1-12) are in the team's time zone.
 * Each event is a small coloured chip that just says Test or Shoot. Hovering (or focusing) it
 * shows a little card with the time, title and place; clicking opens the event's full page.
 */
export default function MonthCalendar({ year, month, events, sar = [], todayKey }: { year: number; month: number; events: Event[]; sar?: SarShoot[]; todayKey: string }) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const cells = monthGrid(year, month);
  const lastRowStart = cells.length - 7;

  const byDay = new Map<string, Event[]>();
  for (const e of events) {
    const k = localDayKey(e.startsAt);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  const sarByDay = new Map<string, SarShoot[]>();
  for (const r of sar) {
    const k = localDayKey(r.date);
    sarByDay.set(k, [...(sarByDay.get(k) ?? []), r]);
  }
  const prev = month === 1 ? `${year - 1}-12` : `${year}-${pad(month - 1)}`;
  const next = month === 12 ? `${year + 1}-01` : `${year}-${pad(month + 1)}`;
  const title = new Intl.DateTimeFormat("en-BD", { month: "long", year: "numeric", timeZone: "UTC" }).format(first);

  // The grid isn't clipped (so hover cards can spill over), so its corner cells carry the rounding.
  const corner = (i: number) =>
    i === lastRowStart ? "rounded-bl-xl" : i === cells.length - 1 ? "rounded-br-xl" : "";

  return (
    <div className="card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="h2">{title}</h2>
        <div className="flex gap-2">
          <Link href={`/?month=${prev}`} className="btn-secondary" aria-label="Previous month">Previous</Link>
          <Link href="/" className="btn-secondary">Today</Link>
          <Link href={`/?month=${next}`} className="btn-secondary" aria-label="Next month">Next</Link>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-px rounded-xl border border-white/10 bg-white/10 text-xs">
        {WEEKDAYS.map((d, i) => (
          <div key={d} className={`bg-(--surface-cell) px-2 py-1.5 text-[11px] font-medium tracking-wide text-slate-400 uppercase ${i === 0 ? "rounded-tl-xl" : i === 6 ? "rounded-tr-xl" : ""}`}>{d}</div>
        ))}
        {cells.map(({ key, day, inMonth }, i) => {
          const list = byDay.get(key) ?? [];
          const col = i % 7;
          const isToday = key === todayKey;
          // Days of the months before and after are dimmed, but their tests and shoots still show.
          return (
            <div key={key} className={`min-h-24 p-1.5 transition-colors duration-200 hover:bg-(--surface-hover) ${isToday ? "bg-(--today) ring-2 ring-inset ring-mars-400/70" : inMonth ? "bg-(--surface-cell)" : "bg-(--surface-off)"} ${corner(i)}`}>
              <div className={`mb-1.5 ${isToday ? "font-semibold text-mars-300" : inMonth ? "text-slate-500" : "text-slate-600"}`}>
                {inMonth || day !== 1 ? day : new Intl.DateTimeFormat("en-BD", { month: "short", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`)) + " 1"}
              </div>
              <div className="flex flex-col gap-1">
                {list.map((e) => <EventChip key={e.id} e={e} alignRight={col >= 4} />)}
                {(sarByDay.get(key) ?? []).map((r) => <SarChip key={r.id} r={r} alignRight={col >= 4} />)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EventChip({ e, alignRight }: { e: Event; alignRight: boolean }) {
  const kind = eventKind(e.type);
  const style = KIND_STYLE[kind];
  const time = `${fmtTime(e.startsAt)}${e.endsAt ? ` – ${fmtTime(e.endsAt)}` : ""}`;
  return (
    <Link
      href={`/events/${e.id}`}
      aria-label={`${kind}: ${e.title}, ${time}${e.location ? `, ${e.location}` : ""}. Open details`}
      className={`group/chip relative flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] font-semibold leading-none transition-[background-color,translate] duration-200 hover:z-40 hover:-translate-y-px focus-visible:z-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${style.chip}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
      <span className="truncate">{kind}</span>

      {/* Hover card */}
      <span
        role="tooltip"
        className={`pointer-events-none absolute bottom-[calc(100%+8px)] z-30 w-56 max-sm:hidden translate-y-1 scale-[0.98] rounded-xl border border-white/15 bg-(--surface-pop) p-3 text-left text-xs font-normal leading-snug text-slate-200 opacity-0 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.8)] transition-[opacity,translate,scale] duration-200 ease-out group-hover/chip:translate-y-0 group-hover/chip:scale-100 group-hover/chip:opacity-100 group-hover/chip:delay-100 group-focus-visible/chip:translate-y-0 group-focus-visible/chip:scale-100 group-focus-visible/chip:opacity-100 ${alignRight ? "right-0 origin-bottom-right" : "left-0 origin-bottom-left"}`}
      >
        <span className={`mb-1 flex items-center gap-1.5 text-[10px] font-semibold tracking-widest uppercase ${style.text}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />{kind}
        </span>
        <span className="block font-display text-sm font-semibold text-white">{e.title}</span>
        <span className="mt-1.5 flex items-center gap-1.5 text-slate-300">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
          {time}
        </span>
        {e.location ? (
          <span className="mt-1 flex items-center gap-1.5 text-slate-400">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>
            <span className="truncate">{e.location}</span>
          </span>
        ) : null}
        {e.instructions ? <span className="mt-1.5 line-clamp-2 block text-slate-400">{e.instructions}</span> : null}
        <span className="mt-2 block text-[10px] font-medium tracking-wide text-slate-500 uppercase">Click for full details →</span>
      </span>
    </Link>
  );
}

/** A SAR shoot on the calendar: violet chip, hover card with the sub-team, what we film and the status. */
function SarChip({ r, alignRight }: { r: SarShoot; alignRight: boolean }) {
  return (
    <Link
      href={r.status === "DONE" ? `/sar/${r.id}` : `/sar?open=${r.id}#sar-${r.id}`}
      aria-label={`SAR shoot: ${r.subTeam}, ${r.topic}, ${fmtTime(r.date)}. Open the SAR tracker`}
      className="group/chip relative flex items-center gap-1.5 rounded-md bg-violet-500/20 px-1.5 py-1 text-[11px] leading-none font-semibold text-violet-100 ring-1 ring-violet-400/45 ring-inset transition-[background-color,translate] duration-200 hover:z-40 hover:-translate-y-px hover:bg-violet-500/35 focus-visible:z-40 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
      <span className="truncate">SAR</span>
      <span
        role="tooltip"
        className={`pointer-events-none absolute bottom-[calc(100%+8px)] z-30 w-56 max-sm:hidden translate-y-1 scale-[0.98] rounded-xl border border-white/15 bg-(--surface-pop) p-3 text-left text-xs leading-snug font-normal text-slate-200 opacity-0 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.8)] transition-[opacity,translate,scale] duration-200 ease-out group-hover/chip:translate-y-0 group-hover/chip:scale-100 group-hover/chip:opacity-100 group-hover/chip:delay-100 group-focus-visible/chip:translate-y-0 group-focus-visible/chip:scale-100 group-focus-visible/chip:opacity-100 ${alignRight ? "right-0 origin-bottom-right" : "left-0 origin-bottom-left"}`}
      >
        <span className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold tracking-widest text-violet-300 uppercase">
          <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />SAR · {r.subTeam}
        </span>
        <span className="block font-display text-sm font-semibold text-white">{r.topic}</span>
        <span className="mt-1.5 block text-slate-300">{fmtTime(r.date)}{r.place ? ` · ${r.place}` : ""}</span>
        <span className="mt-1 block text-slate-400">{sarStatusLabel(r.status)}</span>
        <span className="mt-2 block text-[10px] font-medium tracking-wide text-slate-500 uppercase">{r.status === "DONE" ? "Click for the report →" : "Click to open it in the tracker →"}</span>
      </span>
    </Link>
  );
}
