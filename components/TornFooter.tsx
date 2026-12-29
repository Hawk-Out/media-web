"use client";

/* The UMRT footer, after the one on the LEAF dashboard: a Mars-orange poster pinned over pale
   paper. When it scrolls into view the pin drops, stabs, and the sheet rips from the pin
   outwards, showing the #UMRT badge and name printed on the paper underneath. Click the pin and
   it rips a new edge. Drawn with SVG from numbers; nothing is fetched. */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { brand } from "@/lib/brand";
import Logo from "@/components/Logo";

const N = 72;
const FLAPS = 5;
type Flap = { at: number; span: number; len: number; skew: number; dir: number };
type Tear = { ys: number[]; rim: number[]; lag: number[]; flaps: Flap[] };

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const XS = Array.from({ length: N }, (_, i) => -0.02 + (i / (N - 1)) * 1.04);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (t: number) => {
  const x = clamp(t);
  return x === 0 || x === 1 ? x : 1 + 1.9 * Math.pow(x - 1, 3) + 0.9 * Math.pow(x - 1, 2);
};
const easeInOut = (t: number) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

/** A ridge that is highest under the pin and hangs lower towards both edges. */
function makeTear(seed: number): Tear {
  const r = rng(seed);
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const ys: number[] = [];
  const rim: number[] = [];
  const lag: number[] = [];
  XS.forEach((x) => {
    const d = Math.min(1, Math.abs(x - 0.5) * 2);
    const base = 0.5 + 0.27 * Math.pow(d, 1.3);
    const wander = (0.024 * Math.sin(x * 8 + ph[0]!) + 0.014 * Math.sin(x * 15 + ph[1]!) + 0.008 * Math.sin(x * 31 + ph[2]!)) * (0.4 + 0.6 * d);
    const jag = (r() - 0.5) * 0.026 * (r() < 0.15 ? 2.2 : 1);
    ys.push(clamp(base + wander + jag, Math.abs(x - 0.5) < 0.14 ? 0.47 : 0.52, 0.84));
    rim.push(1.4 + r() * 3.4);
    lag.push(Math.min(0.46, d * 0.38 + 0.04 + r() * 0.014));
  });
  const slots = [0.08, 0.27, 0.42, 0.7, 0.9];
  const flaps = slots.map((s, k) => {
    const span = 3 + Math.floor(r() * 4);
    const at = clamp(Math.round((s + (r() - 0.5) * 0.05) * (N - 1)), 0, N - 1 - span);
    const dir = k === 2 ? -1 : 1;
    const outer = k === 0 || k === slots.length - 1;
    return { at, span, dir, skew: (r() - 0.5) * 1.1, len: dir < 0 ? 0.03 + r() * 0.02 : outer ? 0.08 + r() * 0.04 : 0.045 + r() * 0.04 };
  });
  return { ys, rim, lag, flaps };
}

const r1 = (v: number) => Math.round(v * 10) / 10;
function sheetD(ys: number[], W: number, H: number, off?: number[]) {
  let d = `M-20 -20L${W + 20} -20`;
  for (let i = ys.length - 1; i >= 0; i--) d += `L${r1(XS[i]! * W)} ${r1(ys[i]! * H - (off ? off[i]! : 0))}`;
  return d + "Z";
}
function flapD(ys: number[], f: Flap, W: number, H: number, open: number) {
  if (open < 0.01) return "";
  const b = Math.min(ys.length - 1, f.at + f.span);
  const top: [number, number][] = [];
  for (let k = f.at; k <= b; k++) top.push([XS[k]! * W, ys[k]! * H]);
  const A = top[0]!;
  const B = top[top.length - 1]!;
  const L = f.len * H * open;
  const tip: [number, number] = [(A[0] + B[0]) / 2 + f.skew * L, (A[1] + B[1]) / 2 + f.dir * L];
  const pts = [...top, [(B[0] * 2 + tip[0]) / 3 + 3, (B[1] * 2 + tip[1]) / 3], tip, [(A[0] * 2 + tip[0]) / 3 - 3, (A[1] * 2 + tip[1]) / 3]];
  return "M" + pts.map((p) => `${r1(p[0]!)} ${r1(p[1]!)}`).join("L") + "Z";
}

function Clock({ zone, label }: { zone: string; label: string }) {
  const [t, setT] = useState("--:--");
  useEffect(() => {
    const f = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone });
    const tick = () => setT(f.format(new Date()));
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, [zone]);
  const [h, m] = t.split(":");
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[12.5px] font-bold">
      <span className="relative flex size-2"><span className="absolute inset-0 animate-ping rounded-full bg-mars-300 opacity-60" /><span className="relative size-2 rounded-full bg-mars-300" /></span>
      {label} {h}
      <i className="not-italic [animation:umrt-blink_1s_steps(1)_infinite]">:</i>
      {m}
    </span>
  );
}

function Pin({ lift }: { lift: "idle" | "up" | "stab" }) {
  const y = lift === "up" ? -26 : lift === "stab" ? 0 : -140;
  return (
    <svg viewBox="0 0 100 200" width="46" height="92" aria-hidden="true" style={{ transform: `translateY(${y}px) rotate(${lift === "stab" ? -8 : -14}deg)`, transition: lift === "stab" ? "transform .32s cubic-bezier(.55,0,.9,.5)" : "transform .5s cubic-bezier(.22,1,.36,1)", transformOrigin: "50% 100%" }}>
      <defs>
        <linearGradient id="pinS" x1="0" x2="1">
          <stop offset="0" stopColor="#7a4d0a" />
          <stop offset=".3" stopColor="#d99a2b" />
          <stop offset=".45" stopColor="#ffe3a6" />
          <stop offset=".62" stopColor="#d99a2b" />
          <stop offset="1" stopColor="#5a3806" />
        </linearGradient>
        <radialGradient id="pinT" cx=".38" cy=".3" r=".8">
          <stop offset="0" stopColor="#fff0c8" />
          <stop offset=".55" stopColor="#e0a535" />
          <stop offset="1" stopColor="#8a5a10" />
        </radialGradient>
        <linearGradient id="pinN" x1="0" x2="1">
          <stop offset="0" stopColor="#6b5a40" />
          <stop offset=".4" stopColor="#f1e9d4" />
          <stop offset="1" stopColor="#4d3d22" />
        </linearGradient>
      </defs>
      <path d="M48.3 112h3.4l-.7 76-1 4-1-4z" fill="url(#pinN)" />
      <path d="M28 103v6.5a22 7 0 0 0 44 0V103z" fill="url(#pinS)" />
      <ellipse cx="50" cy="103" rx="22" ry="7" fill="url(#pinT)" />
      <path d="M41.5 38c1.6 16 4.6 26 3 36-1.8 10-13 19-14.6 29h40.2c-1.6-10-12.8-19-14.6-29-1.6-10 1.4-20 3-36z" fill="url(#pinS)" />
      <path d="M16 22v14a34 13 0 0 0 68 0V22z" fill="url(#pinS)" />
      <ellipse cx="50" cy="22" rx="34" ry="13" fill="url(#pinT)" />
      <ellipse cx="38" cy="17.5" rx="12" ry="4" fill="#fbf6ea" opacity=".65" />
    </svg>
  );
}

type FooterLink = { href: string; label: string };

const ICON = {
  up: <path d="M12 19V5m0 0-6 6m6-6 6 6" />,
  yt: <><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="m10 9.5 5 2.5-5 2.5z" fill="currentColor" stroke="none" /></>,
  fb: <path d="M14 8h3V4.5h-3A4 4 0 0 0 10 8.5V11H7.5v3.5H10V21h3.5v-6.5h3l.5-3.5h-3.5V8.8c0-.5.3-.8.5-.8Z" />,
};
const Svg = ({ k }: { k: keyof typeof ICON }) => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICON[k]}</svg>
);

export default function TornFooter({ links = [], links2 = [], timeZone = "Asia/Dhaka", seed = 11, note }: {
  links?: FooterLink[];
  links2?: FooterLink[];
  timeZone?: string;
  seed?: number;
  note?: string;
}) {
  const root = useRef<HTMLElement>(null);
  const sheet = useRef<SVGPathElement>(null);
  const rim = useRef<SVGPathElement>(null);
  const flapEls = useRef<(SVGPathElement | null)[]>([]);
  const st = useRef({ W: 0, H: 0, tear: makeTear(seed), from: [] as number[], ys: [] as number[], mode: "wait" as "wait" | "intro" | "morph" | "rest", t0: 0, dur: 1500, raf: 0, seed }).current;
  const [pin, setPin] = useState<"idle" | "up" | "stab">("idle");
  const [shown, setShown] = useState(false);

  const frame = useCallback(
    (now: number) => {
      st.raf = 0;
      const { W, H, tear } = st;
      if (!W || !H) return;
      let busy = false;
      let ys: number[];
      let open = 1;
      if (st.mode === "wait") {
        ys = tear.ys.map(() => 1.08);
        open = 0;
      } else if (st.mode === "intro") {
        const p = Math.min(1, (now - st.t0) / st.dur);
        ys = tear.ys.map((y, i) => 1.08 + (y - 1.08) * easeOut((p - tear.lag[i]!) / 0.52));
        open = easeOut((p - 0.55) / 0.45);
        if (p >= 1) st.mode = "rest";
        else busy = true;
      } else if (st.mode === "morph") {
        const p = Math.min(1, (now - st.t0) / st.dur);
        ys = tear.ys.map((y, i) => {
          const a = st.from[i] ?? y;
          return a + (y - a) * easeInOut((p - tear.lag[i]! * 0.6) / 0.6);
        });
        open = easeOut((p - 0.45) / 0.55);
        if (p >= 1) st.mode = "rest";
        else busy = true;
      } else ys = tear.ys;
      st.ys = ys;
      sheet.current?.setAttribute("d", sheetD(ys, W, H, tear.rim));
      rim.current?.setAttribute("d", sheetD(ys, W, H));
      tear.flaps.forEach((f, k) => flapEls.current[k]?.setAttribute("d", flapD(ys, f, W, H, open)));
      if (busy) st.raf = requestAnimationFrame(frame);
    },
    [st],
  );
  const kick = useCallback(() => {
    if (!st.raf) st.raf = requestAnimationFrame(frame);
  }, [st, frame]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      st.W = el.clientWidth;
      st.H = el.clientHeight;
      kick();
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && setShown(true), { threshold: 0.25 });
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(st.raf);
      st.raf = 0;
    };
  }, [st, kick]);

  useEffect(() => {
    if (!shown || st.mode !== "wait") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPin("stab");
      st.mode = "rest";
      kick();
      return;
    }
    setPin("up");
    const a = setTimeout(() => setPin("stab"), 520);
    const b = setTimeout(() => {
      st.mode = "intro";
      st.t0 = performance.now();
      st.dur = 1500;
      kick();
    }, 820);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [shown, st, kick]);

  const rerip = () => {
    if (st.mode === "intro" || st.mode === "morph") return;
    setPin("up");
    setTimeout(() => {
      setPin("stab");
      st.from = st.ys.length ? st.ys : st.tear.ys;
      st.seed += 7;
      st.tear = makeTear(st.seed);
      st.mode = "morph";
      st.t0 = performance.now();
      st.dur = 1200;
      kick();
    }, 260);
  };

  const year = new Date().getFullYear();

  return (
    <footer ref={root} className="umrt-footer relative isolate mt-12 h-[660px] overflow-hidden rounded-[28px] sm:h-[620px]" style={{ background: "var(--uf-paper)" }}>
      <style>{`
        .umrt-footer{--uf-paper:#efe7dc;--uf-paper-ink:#1d1512;--uf-sheet:#c95f1b;--uf-on-sheet:#fff7ed}
        @keyframes umrt-blink{50%{opacity:0}}
      `}</style>

      {/* paper underneath: the badge and the name */}
      <div className="absolute inset-x-0 bottom-0 grid justify-items-center px-4 pb-6 text-center" style={{ color: "var(--uf-paper-ink)" }}>
        <p className="bg-gradient-to-r from-mars-700 via-mars-600 to-dusk bg-clip-text text-[13px] font-extrabold tracking-[.3em] text-transparent uppercase">{brand.team} · {brand.unit}</p>
        <div className="flex items-center gap-[2vw]">
          <Logo large className="h-[clamp(64px,13vw,170px)] w-[clamp(64px,13vw,170px)] shadow-[0_10px_30px_-10px_rgb(0_0_0/0.5)]" />
          <p className="font-display text-[clamp(88px,19vw,230px)] leading-[.82] font-black tracking-[-0.06em]">{brand.short}.</p>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12px] font-semibold opacity-75">
          <span>© {year} {brand.team}</span>
          <span>{brand.hashtag}</span>
          <span>Rover {brand.rover}</span>
          {note ? <span>{note}</span> : null}
        </div>
      </div>

      {/* the sheet, its white fibre rim and the curled flaps */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" style={{ filter: "drop-shadow(0 10px 14px rgba(30,12,4,.35))" }}>
        <defs>
          <linearGradient id="uf-flap" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ebe2d4" />
            <stop offset="1" stopColor="#c8bba6" />
          </linearGradient>
          <linearGradient id="uf-sheet" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d9691d" />
            <stop offset=".6" stopColor="#c45a1b" />
            <stop offset="1" stopColor="#9c4416" />
          </linearGradient>
        </defs>
        <path ref={rim} fill="#fbf6ee" />
        <path ref={sheet} fill="url(#uf-sheet)" />
        {Array.from({ length: FLAPS }, (_, k) => (
          <path key={k} ref={(el) => { flapEls.current[k] = el; }} fill="url(#uf-flap)" stroke="#fbf6ee" strokeWidth="1.2" />
        ))}
      </svg>

      {/* chrome printed on the sheet */}
      <div className="relative z-[2] grid gap-5 p-6 text-[var(--uf-on-sheet)] sm:p-8" style={{ opacity: shown ? 1 : 0, transform: shown ? "none" : "translateY(10px)", transition: "opacity .7s, transform .7s cubic-bezier(.22,1,.36,1)" }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Logo className="h-11 w-11 ring-2 ring-white/70" />
            <div className="leading-tight">
              <b className="font-display text-[17px]">{brand.short} · {brand.unit}</b>
              <p className="text-[12.5px] opacity-85">{brand.team}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Clock zone={timeZone} label="Dhaka" />
            <button type="button" onClick={() => scrollTo({ top: 0, behavior: "smooth" })} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-[12.5px] font-bold transition hover:bg-white/25">
              <Svg k="up" /> Back to top
            </button>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-[1.2fr_1fr_1fr]">
          <div className="grid content-start gap-2.5">
            <p className="text-[12px] font-bold tracking-[.14em] uppercase opacity-75">Follow the rover</p>
            <p className="max-w-xs text-[13px] opacity-90">Shoots, tests and stories from the {brand.team}.</p>
            <div className="flex flex-wrap gap-2">
              <a href={brand.youtube} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[12px] font-bold transition hover:bg-white/25"><Svg k="yt" /> YouTube</a>
              <a href={brand.facebook} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[12px] font-bold transition hover:bg-white/25"><Svg k="fb" /> Facebook</a>
            </div>
          </div>
          {[links, links2].map((col, ci) => col.length ? (
            <nav key={ci} aria-label={ci ? "More pages" : "Pages"} className="grid content-start gap-1 max-sm:hidden">
              <p className="mb-1 text-[12px] font-bold tracking-[.14em] uppercase opacity-75">{ci ? "Team" : "Work"}</p>
              {col.map((l) => (
                <Link key={l.href} href={l.href} className="w-fit text-[13.5px] font-semibold opacity-90 underline-offset-4 transition hover:underline hover:opacity-100">{l.label}</Link>
              ))}
            </nav>
          ) : <div key={ci} className="max-sm:hidden" />)}
        </div>
      </div>

      {/* the pin */}
      <button type="button" onClick={rerip} aria-label="Pin the poster again" title="Click to rip a new edge" className="absolute left-1/2 z-[3] -translate-x-1/2" style={{ top: "calc(47% - 96px)" }}>
        <Pin lift={pin} />
      </button>
    </footer>
  );
}
