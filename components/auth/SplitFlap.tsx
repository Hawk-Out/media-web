"use client";

import { useEffect, useRef, useState } from "react";

/* A departure-board word that flips letter by letter to the next word, after the one on the
   LEAF sign-in page. Purely decorative; screen readers hear the current word. */

const CHARSET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-.%&";

export default function SplitFlap({ words, hold = 2200, flipSpeed = 42, className = "" }: { words: string[]; hold?: number; flipSpeed?: number; className?: string }) {
  const list = words.length ? words : ["UMRT"];
  const size = Math.max(...list.map((w) => w.length));
  const pad = (w: string) => w.toUpperCase().padEnd(size, " ").slice(0, size);
  const [chars, setChars] = useState(() => pad(list[0] ?? "").split(""));
  const [busy, setBusy] = useState<boolean[]>(() => Array(size).fill(false));
  const live = useRef(chars);
  const idx = useRef(0);
  const key = list.join("|");

  useEffect(() => {
    const goal0 = pad(list[0] ?? "").split("");
    live.current = goal0;
    setChars(goal0);
    setBusy(Array(size).fill(false));
    idx.current = 0;
    if (list.length < 2) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timers: number[] = [];
    const flipTo = (target: string) => {
      const goal = pad(target).split("");
      if (reduce) {
        live.current = goal;
        setChars(goal);
        return;
      }
      goal.forEach((g, i) => {
        timers.push(
          window.setTimeout(() => {
            const step = () => {
              const cur = live.current[i] ?? " ";
              if (cur === g) {
                setBusy((b) => b.map((v, j) => (j === i ? false : v)));
                return;
              }
              const next = CHARSET.includes(g) ? CHARSET[(Math.max(0, CHARSET.indexOf(cur)) + 1) % CHARSET.length]! : g;
              live.current = live.current.map((c, j) => (j === i ? next : c));
              setChars(live.current);
              setBusy((b) => b.map((v, j) => (j === i ? true : v)));
              timers.push(window.setTimeout(step, flipSpeed));
            };
            step();
          }, i * 60),
        );
      });
    };
    let cycle = 0;
    const loop = () => {
      idx.current = (idx.current + 1) % list.length;
      flipTo(list[idx.current] ?? "");
      cycle = window.setTimeout(loop, hold + size * 60 + CHARSET.length * flipSpeed * 0.6);
    };
    cycle = window.setTimeout(loop, hold);
    return () => {
      clearTimeout(cycle);
      timers.forEach(clearTimeout);
      timers = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hold, flipSpeed, size]);

  return (
    <div className={`inline-flex max-w-full gap-[0.1em] overflow-hidden rounded-[0.3em] bg-[#1a1210] p-[0.22em] text-[20px] shadow-[inset_0_0_0_1px_rgba(255,255,255,.06),0_14px_30px_-16px_rgba(0,0,0,.7)] sm:text-[26px] ${className}`}>
      <span className="sr-only" aria-live="polite">{chars.join("").trim()}</span>
      <span aria-hidden="true" className="contents">
        {chars.map((c, i) => (
          <span key={i} className="relative inline-grid h-[1.45em] w-[1.02em] place-items-center overflow-hidden rounded-[0.14em] bg-[#2a1d18] font-mono font-bold text-[#fff1e0] shadow-[inset_0_-0.06em_0_rgba(0,0,0,0.55)]">
            <span className={`leading-none ${busy[i] ? "animate-[umrt-flip_90ms_ease-in]" : ""} ${c !== " " && /[A-Z]/.test(c) ? "" : "text-mars-300"}`}>{c === " " ? "\u00a0" : c}</span>
            <span className="absolute inset-x-0 top-1/2 h-px -translate-y-px bg-black/60" />
            <span className="absolute inset-x-0 top-0 h-1/2 bg-white/[0.045]" />
          </span>
        ))}
      </span>
    </div>
  );
}
