"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Inbox, Note } from "@/lib/notify";

const POLL_MS = 60_000;
const IDLE_MS = 5 * 60_000; // stop asking when nobody is at the screen, so the database can sleep

const ICONS: Record<string, { tone: string; d: React.ReactNode }> = {
  task: { tone: "text-mars-300 bg-mars-500/15", d: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="m8.5 12 2.5 2.5 4.5-5" /></> },
  event: { tone: "text-sky-300 bg-sky-500/15", d: <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></> },
  gear: { tone: "text-emerald-300 bg-emerald-500/15", d: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9" /></> },
  people: { tone: "text-rose-300 bg-rose-500/15", d: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5" /></> },
  sar: { tone: "text-violet-300 bg-violet-500/15", d: <><rect x="3" y="6" width="12" height="12" rx="3" /><path d="m15 10.5 6-3v9l-6-3" /></> },
  rating: { tone: "text-amber-300 bg-amber-500/15", d: <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8L12 3.5Z" /> },
};

const svg = (d: React.ReactNode, cls = "h-4 w-4") => (
  <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86_400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

/** Talks to app/notifications/route.ts. Null when offline or signed out (the answer is then a page, not JSON). */
async function call(body?: object): Promise<Inbox | null> {
  try {
    const res = await fetch("/notifications", body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }
      : { cache: "no-store" });
    if (!res.ok || !res.headers.get("content-type")?.includes("json")) return null;
    return (await res.json()) as Inbox;
  } catch {
    return null;
  }
}

/** The bell in the top bar: a count of unread notifications and a panel with the latest ones. */
export default function NotificationBell({ initial }: { initial: Inbox }) {
  const [box, setBox] = useState(initial);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const seq = useRef(0); // only the newest answer counts

  // The server sends a fresh inbox whenever the layout is drawn again (e.g. after saving something).
  useEffect(() => { seq.current++; setBox(initial); }, [initial]);

  const sync = useCallback(async (body?: object) => {
    const n = ++seq.current;
    const next = await call(body);
    if (next && n === seq.current) setBox(next);
  }, []);

  // Keep up to date while the tab is in view and someone is using it.
  useEffect(() => {
    let lastActive = Date.now();
    let lastSync = Date.now();
    const refresh = () => { lastSync = Date.now(); void sync(); };
    const onActive = () => {
      const wasIdle = Date.now() - lastActive > IDLE_MS;
      lastActive = Date.now();
      if (wasIdle) refresh();
    };
    const onShow = () => {
      if (document.visibilityState !== "visible") return;
      lastActive = Date.now();
      if (Date.now() - lastSync > 10_000) refresh();
    };
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastActive < IDLE_MS) refresh();
    }, POLL_MS);
    const passive = { passive: true } as const;
    window.addEventListener("pointermove", onActive, passive);
    window.addEventListener("pointerdown", onActive, passive);
    window.addEventListener("keydown", onActive);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pointermove", onActive);
      window.removeEventListener("pointerdown", onActive);
      window.removeEventListener("keydown", onActive);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [sync]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const read = (note: Note) => {
    setOpen(false);
    if (note.read) return;
    setBox((b) => ({ unread: Math.max(0, b.unread - 1), items: b.items.map((i) => (i.id === note.id ? { ...i, read: true } : i)) }));
    void sync({ id: note.id });
  };
  const readAll = () => {
    const newest = box.items[0]?.createdAt;
    if (!newest) return;
    setBox((b) => ({ unread: 0, items: b.items.map((i) => ({ ...i, read: true })) }));
    void sync({ upTo: newest });
  };

  const { unread, items } = box;
  return (
    <div ref={ref} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => { if (!open) void sync(); setOpen(!open); }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        title="Notifications"
        className="relative grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
      >
        {/* The key replays the little ring each time the count changes. */}
        <span key={unread} className={unread ? "bell-ring" : ""}>{svg(<><path d="M6 10a6 6 0 1 1 12 0c0 4.5 1.5 6 2 6.5H4c.5-.5 2-2 2-6.5Z" /><path d="M10 20a2.2 2.2 0 0 0 4 0" /></>)}</span>
        {unread ? (
          <span className="absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-mars-500 px-1 text-[10px] leading-none font-bold text-[#140c06]" aria-hidden>{unread > 99 ? "99+" : unread}</span>
        ) : null}
      </button>
      <span className="sr-only" role="status">{unread ? `${unread} unread notifications` : ""}</span>

      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className="flash-in fixed inset-x-3 top-[68px] z-50 overflow-hidden rounded-2xl border border-white/10 bg-(--surface-pop) shadow-[0_24px_60px_-16px_rgb(0_0_0/0.9)] sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <p className="font-display text-base font-semibold text-white">Notifications</p>
            {unread ? <button type="button" onClick={readAll} className="rounded-lg px-2 py-1 text-xs font-medium text-mars-300 transition hover:bg-white/10">Mark all as read</button> : null}
          </div>
          {items.length ? (
            <ul className="max-h-[min(26rem,65vh)] overflow-y-auto overscroll-contain p-1.5">
              {items.map((n) => {
                const ic = ICONS[n.kind] ?? ICONS.task;
                return (
                  <li key={n.id}>
                    <Link href={n.href} onClick={() => read(n)} className={`flex gap-3 rounded-xl px-2.5 py-2.5 transition hover:bg-white/10 ${n.read ? "" : "bg-white/5"}`}>
                      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${ic.tone}`}>{svg(ic.d)}</span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm break-words ${n.read ? "text-slate-300" : "font-semibold text-white"}`}>{n.title}</span>
                        {n.body ? <span className="mt-0.5 line-clamp-2 block text-xs break-words text-slate-400">{n.body}</span> : null}
                        <span className="mt-1 block text-[11px] text-slate-400">{ago(n.createdAt)}</span>
                      </span>
                      {n.read ? null : <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-mars-500"><span className="sr-only">Unread</span></span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-10 text-center text-sm text-slate-400">Nothing new. Tasks, tests, shoots and gear updates show up here.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
