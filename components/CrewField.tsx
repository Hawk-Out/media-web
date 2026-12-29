"use client";

import { useMemo, useState } from "react";

export type CrewGroup = { label: string; names: string[] };

const MAX = 300;
const split = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean);
/** "Nadia Islam (sound)" counts as Nadia Islam being on it. */
const isFor = (entry: string, name: string) => {
  const e = entry.toLowerCase(), n = name.toLowerCase();
  return e === n || e.startsWith(n + " (");
};

/**
 * "Who's on it" on the SAR form: a text box that stays free to type in ("Rafi (camera)", someone
 * from another team), plus the team's names grouped by role. Tapping a name adds it to the box,
 * tapping it again takes it out. The form still sends one comma-separated text, as before.
 */
export default function CrewField({ id, defaultValue, groups }: { id: string; defaultValue: string; groups: CrewGroup[] }) {
  const [value, setValue] = useState(defaultValue);
  const [q, setQ] = useState("");
  const [full, setFull] = useState(false);
  const entries = split(value);
  const total = groups.reduce((n, g) => n + g.names.length, 0);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return groups.map((g) => ({ ...g, names: t ? g.names.filter((n) => n.toLowerCase().includes(t)) : g.names })).filter((g) => g.names.length);
  }, [groups, q]);

  function toggle(name: string) {
    const list = split(value);
    const next = list.some((e) => isFor(e, name)) ? list.filter((e) => !isFor(e, name)) : [...list, name];
    const text = next.join(", ");
    if (text.length > MAX) { setFull(true); return; }
    setFull(false);
    setValue(text);
  }

  return (
    <div>
      <input
        id={id} name="crew" maxLength={MAX} value={value}
        onChange={(e) => { setValue(e.target.value); setFull(false); }}
        className="input" placeholder="Pick names below, or type, e.g. Rafi (camera), Nadia (sound)"
      />
      {total ? (
        <div className="mt-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-400">Tap a name to add it, tap again to take it out. You can add a job after a name, like &quot;(camera)&quot;.</p>
            {total > 12 ? (
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a name" aria-label="Find a name" className="input max-w-[12rem] py-1.5 text-sm" />
            ) : null}
          </div>
          <div className="space-y-2">
            {shown.map((g) => (
              <div key={g.label} className="flex flex-wrap items-center gap-1.5">
                <span className="w-full text-[11px] font-semibold tracking-wide text-slate-500 uppercase sm:w-32 sm:shrink-0">{g.label}</span>
                {g.names.map((n) => {
                  const on = entries.some((e) => isFor(e, n));
                  return (
                    <button
                      key={n} type="button" aria-pressed={on} onClick={() => toggle(n)}
                      className={`rounded-full px-3 py-1 text-sm ring-1 transition-colors ${on ? "bg-mars-500/25 text-mars-100 ring-mars-400/50" : "bg-white/5 text-slate-300 ring-white/10 hover:bg-white/10 hover:text-white"}`}
                    >
                      {on ? "✓ " : "+ "}{n}
                    </button>
                  );
                })}
              </div>
            ))}
            {!shown.length ? <p className="text-sm text-slate-500">No one by that name.</p> : null}
          </div>
          {full ? <p className="mt-2 text-xs text-rose-300">The box is full ({MAX} characters). Shorten it before adding more.</p> : null}
        </div>
      ) : null}
    </div>
  );
}
