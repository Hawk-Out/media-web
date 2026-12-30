"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

export type CrewGroup = { label: string; names: string[] };

const MAX = 300;
const split = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean);
/** "Nadia Islam (sound)" counts as Nadia Islam being on it. */
const isFor = (entry: string, name: string) => {
  const e = entry.toLowerCase(), n = name.toLowerCase();
  return e === n || e.startsWith(n + " (");
};

type Option = { kind: "person"; name: string; group: string } | { kind: "custom"; text: string };

/**
 * "Who's on it" on the SAR form: a bar that opens a dropdown of the team, grouped by role.
 * Click names to tick them (it stays open, so several can be picked); typing filters the list.
 * Picked people show as chips in the bar, each with an × to take them out.
 * Typing something that isn't a name (a job, "Rafi Ahmed (camera)", or someone from another team)
 * and pressing Enter adds it as written. The form still sends one comma-separated text, as before.
 */
export default function CrewField({ id, defaultValue, groups }: { id: string; defaultValue: string; groups: CrewGroup[] }) {
  const [entries, setEntries] = useState(() => split(defaultValue));
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [full, setFull] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();
  const value = entries.join(", ");
  const total = groups.reduce((n, g) => n + g.names.length, 0);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return groups.map((g) => ({ ...g, names: t ? g.names.filter((n) => n.toLowerCase().includes(t)) : g.names })).filter((g) => g.names.length);
  }, [groups, q]);
  const typed = q.trim().replace(/,/g, " ").replace(/\s+/g, " ");
  const exact = groups.some((g) => g.names.some((n) => n.toLowerCase() === typed.toLowerCase())) || entries.some((e) => e.toLowerCase() === typed.toLowerCase());
  const options: Option[] = [
    ...shown.flatMap((g) => g.names.map((name) => ({ kind: "person" as const, name, group: g.label }))),
    ...(typed && !exact ? [{ kind: "custom" as const, text: typed }] : []),
  ];
  const picked = (name: string) => entries.some((e) => isFor(e, name));

  // Close when clicking or tabbing outside.
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("focusin", away); };
  }, [open]);
  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function commit(next: string[]) {
    if (next.join(", ").length > MAX) { setFull(true); return false; }
    setFull(false);
    setEntries(next);
    return true;
  }
  function choose(o: Option) {
    if (o.kind === "person") {
      if (commit(picked(o.name) ? entries.filter((e) => !isFor(e, o.name)) : [...entries, o.name])) setQ("");
    } else if (commit([...entries, o.text])) setQ("");
    input.current?.focus();
  }
  const remove = (i: number) => { commit(entries.filter((_, j) => j !== i)); input.current?.focus(); };

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (!open) setOpen(true); else setActive((a) => Math.min(a + 1, options.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter") {
      // Enter picks from the list; it never submits the whole form from here.
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      const o = options[active];
      if (o) choose(o);
    } else if (e.key === "Escape") { if (open) { e.preventDefault(); setOpen(false); } }
    else if (e.key === "Backspace" && !q && entries.length) remove(entries.length - 1);
    else if (e.key === "," && typed) { e.preventDefault(); if (commit([...entries, typed])) setQ(""); }
  }

  let i = -1;
  return (
    <div ref={root} className="relative">
      <input type="hidden" name="crew" value={value} />
      <div
        className={`input flex min-h-[2.75rem] cursor-text flex-wrap items-center gap-1.5 py-1.5 pr-10 ${open ? "border-mars-400/60 bg-white/[0.07] ring-2 ring-mars-400/20" : ""}`}
        onPointerDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); input.current?.focus(); setOpen(true); } }}
      >
        {entries.map((e, j) => (
          <span key={`${e}-${j}`} className="inline-flex max-w-full items-center gap-1 rounded-full bg-mars-500/20 py-0.5 pr-1 pl-2.5 text-sm text-mars-100 ring-1 ring-mars-400/40">
            <span className="truncate">{e}</span>
            <button type="button" onClick={() => remove(j)} aria-label={`Take ${e} off`} className="grid h-5 w-5 place-items-center rounded-full text-mars-200 hover:bg-white/15 hover:text-white">×</button>
          </span>
        ))}
        <input
          ref={input} id={id} value={q} autoComplete="off"
          onChange={(e) => { setQ(e.target.value); setOpen(true); setFull(false); }}
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKey}
          role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={open && options[active] ? `${listId}-${active}` : undefined}
          placeholder={entries.length ? "Add someone…" : total ? "Click to choose who's on it" : "Type names, e.g. Rafi (camera), Nadia (sound)"}
          className="min-w-[9rem] flex-1 bg-transparent py-1 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        <button
          type="button" tabIndex={-1} aria-label={open ? "Close the list" : "Open the list"}
          onClick={() => { setOpen((o) => !o); input.current?.focus(); }}
          className="absolute top-1/2 right-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </div>

      {open ? (
        <div className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-white/10 bg-(--surface-pop) shadow-[0_16px_40px_-12px_rgb(0_0_0/0.8)]">
          <div ref={list} id={listId} role="listbox" aria-multiselectable="true" aria-label="Team" className="max-h-72 overflow-y-auto overscroll-contain py-1">
            {shown.map((g) => (
              <div key={g.label} role="group" aria-label={g.label}>
                <p className="sticky top-0 z-10 bg-(--surface-pop) px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{g.label} <span className="text-slate-600">{g.names.length}</span></p>
                {g.names.map((name) => {
                  i += 1;
                  const n = i, on = picked(name);
                  return (
                    <div
                      key={name} id={`${listId}-${n}`} data-i={n} role="option" aria-selected={on}
                      onPointerDown={(e) => e.preventDefault()} onClick={() => choose({ kind: "person", name, group: g.label })} onPointerMove={() => setActive(n)}
                      className={`mx-1 flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm ${n === active ? "bg-white/[0.08] text-white" : "text-slate-200"}`}
                    >
                      <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] ${on ? "border-mars-400 bg-mars-500 text-ink" : "border-white/25"}`} aria-hidden>{on ? "✓" : ""}</span>
                      <span className="truncate">{name}</span>
                    </div>
                  );
                })}
              </div>
            ))}
            {options.at(-1)?.kind === "custom" ? (() => {
              i += 1;
              const n = i, text = typed;
              return (
                <div
                  id={`${listId}-${n}`} data-i={n} role="option" aria-selected={false}
                  onPointerDown={(e) => e.preventDefault()} onClick={() => choose({ kind: "custom", text })} onPointerMove={() => setActive(n)}
                  className={`mx-1 mt-1 flex cursor-pointer items-center gap-2.5 rounded-lg border-t border-white/5 px-2 py-1.5 text-sm ${n === active ? "bg-white/[0.08] text-white" : "text-slate-300"}`}
                >
                  <span className="grid h-4 w-4 shrink-0 place-items-center text-mars-300" aria-hidden>+</span>
                  <span className="truncate">Add &ldquo;{text}&rdquo;</span>
                </div>
              );
            })() : null}
            {!options.length ? <p className="px-3 py-2 text-sm text-slate-500">{total ? "No one by that name." : "Type a name and press Enter."}</p> : null}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-white/10 px-3 py-2 text-xs text-slate-400">
            <span>{entries.length ? `${entries.length} on it` : "Nobody yet"} · type a job like &ldquo;Rafi (camera)&rdquo; and press Enter</span>
            <button type="button" onClick={() => setOpen(false)} className="rounded-md px-2 py-1 font-semibold text-mars-300 hover:bg-white/10">Done</button>
          </div>
        </div>
      ) : null}
      {full ? <p className="mt-1 text-xs text-rose-300">That&apos;s the most this field holds ({MAX} characters). Take someone off first.</p> : null}
    </div>
  );
}
