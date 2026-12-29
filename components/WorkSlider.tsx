"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { brand } from "@/lib/brand";
import { WORK_KINDS, type WorkFormat, type WorkItem } from "@/lib/work";
import { YouTubeIcon, FacebookIcon } from "@/components/Social";

/*
 * "Our work", laid out like a studio showreel.
 * - Coloured points for each kind of work (Reels, Explainers, Botcast, 2-minute films,
 *   Documentation). Hover one to light up its cards; click it to glide to the first one.
 * - Each card has its kind's colour. Hovering a card shows its type, length (when known) and a
 *   short line, with a Watch link.
 * - Desktop: the section pins while you scroll and the cards glide from the first to the last,
 *   with a colour-coded timeline and a playhead underneath. Phones: a swipeable row.
 *
 * Smoothness: nothing inside a moving card uses a backdrop blur (a blur that moves has to be
 * redrawn on every frame), the glow behind is plain gradients, every image is loaded and decoded
 * before it slides in, and each frame only writes transforms (one layout read per frame).
 */

const CARD_H = "h-[460px]";
const KIND = Object.fromEntries(WORK_KINDS.map((k) => [k.format, k])) as Record<WorkFormat, (typeof WORK_KINDS)[number]>;

function Card({ item, index }: { item: WorkItem; index: number }) {
  const kind = KIND[item.format];
  return (
    <a
      href={item.href ?? brand.youtube}
      target="_blank"
      rel="noopener noreferrer"
      data-card
      data-kind={item.format}
      style={{ ["--tone" as string]: kind.tone }}
      className={`work-card group relative block shrink-0 snap-center rounded-[28px] p-2.5 ${item.wide ? "w-[min(560px,86vw)]" : "w-[260px]"}`}
    >
      <div className={`relative overflow-hidden rounded-[20px] bg-[#120e10] ${CARD_H}`}>
        <img
          src={item.image}
          alt=""
          width={item.wide ? 1280 : 720}
          height={item.wide ? 720 : 1280}
          loading="eager"
          decoding="async"
          draggable={false}
          className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] ${item.wide ? "object-center" : "object-top"}`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-transparent" />

        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span className="work-chip rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase">{item.format === "Podcast" ? "Botcast" : item.format}</span>
          {item.views ? (
            <span className="flex items-center gap-1 rounded-full border border-white/20 bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white">
              <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
              {item.views}
            </span>
          ) : null}
        </div>
        <span className="absolute top-3 right-3 font-display text-xs font-semibold text-white/60 tabular-nums">{String(index + 1).padStart(2, "0")}</span>

        <span aria-hidden className="work-play absolute top-1/2 left-1/2 grid h-16 w-16 place-items-center rounded-full text-white">
          <svg viewBox="0 0 24 24" className="ml-1 h-6 w-6" fill="currentColor"><path d="M8 5v14l11-7L8 5Z" /></svg>
        </span>

        {/* Caption. On hover it opens to show the type, length and a Watch line. */}
        <div className="work-caption absolute inset-x-2 bottom-2 rounded-2xl p-3">
          <p lang="bn" className="font-bangla text-[17px] leading-snug font-semibold text-white">{item.title}</p>
          <p className="mt-1 text-xs text-slate-300">{item.subtitle}</p>
          <div className="work-more grid">
            <div className="overflow-hidden">
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/10 pt-3 text-[11.5px] text-slate-200">
                <span className="flex items-center gap-1.5 font-semibold"><span className="h-2 w-2 rounded-full" style={{ background: kind.tone }} />{kind.label}</span>
                {item.length ? <span className="rounded-md bg-white/10 px-1.5 py-0.5 tabular-nums">{item.length}</span> : null}
                <span className="text-slate-400">{kind.note}</span>
                <span className="ml-auto font-semibold" style={{ color: kind.tone }}>Watch →</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </a>
  );
}

function EndCard() {
  return (
    <div data-card className={`relative flex w-[260px] shrink-0 snap-center flex-col justify-between rounded-[28px] border border-mars-400/30 bg-gradient-to-br from-mars-500/25 to-[#141115] p-6 ${CARD_H}`}>
      <div>
        <p className="text-xs font-semibold tracking-widest text-mars-300 uppercase">There&apos;s more</p>
        <p className="mt-3 font-display text-3xl leading-tight font-bold text-white">Watch every episode and reel.</p>
        <p className="mt-3 text-sm text-slate-300">Bangla science explainers, the Botcast and behind-the-scenes from the rover lab.</p>
      </div>
      <div className="space-y-2">
        <a href={brand.youtube} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500">
          <YouTubeIcon className="h-4 w-4" /> YouTube channel
        </a>
        <a href={brand.facebook} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-xl bg-[#1877f2] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110">
          <FacebookIcon className="h-4 w-4" /> Facebook page
        </a>
      </div>
    </div>
  );
}

export default function WorkSlider({ items }: { items: WorkItem[] }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const goTo = useRef<(index: number) => void>(() => {});
  const [height, setHeight] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const counts = Object.fromEntries(WORK_KINDS.map((k) => [k.format, items.filter((i) => i.format === k.format).length])) as Record<WorkFormat, number>;
  const activeKind = items[active] ? KIND[items[active].format] : null;

  // Light up one kind's cards. CSS does the dimming, so nothing re-renders.
  const highlight = (format: WorkFormat | null) => {
    const t = trackRef.current;
    if (!t) return;
    if (format) t.dataset.filter = format;
    else delete t.dataset.filter;
  };

  useEffect(() => {
    const outer = outerRef.current, track = trackRef.current;
    if (!outer || !track) return;
    const desktop = window.matchMedia("(min-width: 768px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cards = Array.from(track.querySelectorAll<HTMLElement>("[data-card]"));
    let distance = 0, raf = 0, lastActive = -1, lastP = -1;
    // Card centres measured once (offsetLeft ignores transforms), so scrolling never forces a layout.
    let centers: number[] = [];

    const measure = () => {
      if (!desktop.matches) { setHeight(null); return; }
      distance = Math.max(0, track.scrollWidth - window.innerWidth);
      centers = cards.map((c) => c.offsetLeft + c.offsetWidth / 2);
      setHeight(distance + window.innerHeight);
    };

    // Decode every thumbnail up front, so none of them stalls a frame as it slides into view.
    track.querySelectorAll("img").forEach((img) => { img.decode?.().catch(() => {}); });

    let pCur = -1, lastT = 0;
    const apply = (p: number) => {
      if (p === lastP) return;
      lastP = p;
      const shift = -p * distance;
      track.style.transform = `translate3d(${shift.toFixed(2)}px,0,0)`;
      if (backdropRef.current) backdropRef.current.style.transform = `translate3d(${((p - 0.5) * 30).toFixed(3)}%,0,0)`;
      if (headRef.current) headRef.current.style.transform = `translate3d(${(p * 100).toFixed(3)}%,0,0)`;
      const mid = window.innerWidth / 2;
      let best = 0, bestD = Infinity;
      cards.forEach((c, i) => {
        const d = (centers[i] + shift - mid) / mid; // -1 left edge … 1 right edge
        if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = i; }
        if (!reduce) {
          const k = Math.max(-1.2, Math.min(1.2, d));
          c.style.transform = `perspective(1100px) rotateY(${(k * -14).toFixed(2)}deg) translateZ(${(-Math.abs(k) * 50).toFixed(1)}px)`;
        }
      });
      const next = p > 0.97 ? items.length - 1 : Math.min(best, items.length - 1);
      if (next !== lastActive) { lastActive = next; setActive(next); } // re-render only when the number changes
    };

    // Progress eases toward the scroll position, so wheel notches glide instead of stepping.
    // With the landing page's smooth scrolling on, the scroll is already eased: follow it exactly.
    const update = (now: number = performance.now()) => {
      raf = 0;
      if (!desktop.matches) { track.style.transform = ""; cards.forEach((c) => (c.style.transform = "")); pCur = -1; return; }
      const rect = outer.getBoundingClientRect(); // the only layout read per frame
      const offscreen = rect.bottom < 0 || rect.top > window.innerHeight;
      const total = rect.height - window.innerHeight;
      const target = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
      const direct = reduce || offscreen || pCur < 0 || document.documentElement.classList.contains("smooth-scroll");
      const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 1 / 60;
      lastT = now;
      pCur = direct ? target : pCur + (target - pCur) * (1 - Math.exp(-14 * dt));
      if (Math.abs(target - pCur) < 0.0004) pCur = target;
      if (!offscreen) apply(pCur);
      if (pCur !== target) raf = requestAnimationFrame(update);
      else lastT = 0;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };

    // Clicking a kind glides the page (desktop) or the row (phones) to that kind's first card.
    goTo.current = (i: number) => {
      const card = cards[i];
      if (!card) return;
      if (!desktop.matches) { card.scrollIntoView({ behavior: reduce ? "auto" : "smooth", inline: "center", block: "nearest" }); return; }
      const mid = window.innerWidth / 2;
      const p = distance ? Math.min(1, Math.max(0, (centers[i] - mid) / distance)) : 0;
      const top = outer.getBoundingClientRect().top + window.scrollY + p * (outer.offsetHeight - window.innerHeight);
      window.scrollTo({ top: Math.round(top) + 1, behavior: reduce ? "auto" : "smooth" });
    };

    measure(); update();
    // Re-measure once every thumbnail has its size, so the last card is never cut short.
    const imgs = Array.from(track.querySelectorAll("img"));
    imgs.forEach((img) => { if (!img.complete) img.addEventListener("load", () => { measure(); lastP = -1; onScroll(); }, { once: true }); });
    window.addEventListener("scroll", onScroll, { passive: true });
    const onResize = () => { measure(); lastP = -1; onScroll(); };
    window.addEventListener("resize", onResize);
    desktop.addEventListener("change", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      desktop.removeEventListener("change", onResize);
    };
  }, [items.length]);

  const legend = (vertical: boolean) => (
    <ul className={vertical ? "grid gap-1" : "flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"} onMouseLeave={() => highlight(null)}>
      {WORK_KINDS.map((k) => {
        const n = counts[k.format];
        const first = items.findIndex((i) => i.format === k.format);
        return (
          <li key={k.format} className="shrink-0">
            <button
              type="button"
              disabled={!n}
              onMouseEnter={() => highlight(n ? k.format : null)}
              onFocus={() => highlight(n ? k.format : null)}
              onBlur={() => highlight(null)}
              onClick={() => first >= 0 && goTo.current(first)}
              style={{ ["--tone" as string]: k.tone }}
              className={`work-point flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left ${activeKind?.format === k.format ? "is-current" : ""}`}
            >
              <span className="work-dot h-2.5 w-2.5 shrink-0 rounded-full" />
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold whitespace-nowrap text-white">{k.label}</span>
                {vertical ? <span className="block truncate text-[11.5px] text-slate-400">{n ? k.note : "Coming soon"}</span> : null}
              </span>
              <span className="ml-auto font-display text-xs text-slate-400 tabular-nums">{n ? String(n).padStart(2, "0") : "–"}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  // Timeline under the cards: one coloured segment per piece, roughly as wide as its card.
  const weights = items.map((i) => (i.wide ? 2.15 : 1));

  return (
    <div ref={outerRef} id="work" className="relative left-1/2 w-screen -translate-x-1/2 scroll-mt-0" style={height ? { height } : undefined}>
      {/* `relative` keeps the big outline text below clipped on phones too (md:sticky does it on desktop). */}
      <div className="relative flex flex-col justify-center overflow-hidden py-16 md:sticky md:top-0 md:h-screen md:py-0">
        {/* Colour behind the cards: plain gradients, no blur filter. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-[1] bg-[radial-gradient(32rem_24rem_at_12%_30%,rgb(247_148_29/0.28),transparent_70%),radial-gradient(36rem_28rem_at_88%_75%,rgb(194_65_127/0.22),transparent_70%)]">
          <div ref={backdropRef} className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-display text-[22vw] leading-none font-bold whitespace-nowrap text-transparent [-webkit-text-stroke:2px_rgb(247_148_29/0.18)] will-change-transform">
            {brand.hashtag} MEDIA
          </div>
        </div>

        <div className="mx-auto mb-6 grid w-full max-w-6xl items-end gap-6 px-4 md:grid-cols-[1fr_auto]">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold tracking-widest text-mars-400 uppercase">
              <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75 motion-reduce:hidden" /><span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" /></span>
              Showreel · What we&apos;ve made
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">Our work</h2>
            <p className="mt-2 max-w-md text-sm text-slate-400 md:hidden">Swipe to see more →</p>
            <p className="mt-2 hidden max-w-md text-sm text-slate-400 md:block">Keep scrolling and the reel plays past. Point at a kind of work to light it up, or click it to jump there.</p>
          </div>
          <div className="hidden w-64 md:block">{legend(true)}</div>
        </div>
        <div className="mb-4 px-4 md:hidden">{legend(false)}</div>

        <div className="-my-8 overflow-x-auto py-8 [scrollbar-width:none] md:overflow-visible [&::-webkit-scrollbar]:hidden snap-x snap-mandatory md:snap-none">
          <div ref={trackRef} className="work-track flex w-max items-end gap-5 px-[max(1rem,calc((100vw-72rem)/2+1rem))] will-change-transform">
            {items.map((item, i) => <Card key={item.image} item={item} index={i} />)}
            <EndCard />
          </div>
        </div>

        {/* Timeline with a playhead (desktop) */}
        <div className="mx-auto mt-8 hidden w-full max-w-6xl items-center gap-5 px-4 md:flex">
          <div className="relative flex-1">
            <div className="flex h-1.5 gap-1 overflow-hidden rounded-full">
              {items.map((item, i) => (
                <span key={item.image} className="h-full rounded-full transition-opacity duration-300" style={{ flex: weights[i], background: KIND[item.format].tone, opacity: i === active ? 1 : 0.32 }} />
              ))}
            </div>
            <div ref={headRef} className="pointer-events-none absolute inset-0 will-change-transform" style={{ transform: "translate3d(0,0,0)" }}>
              <span className="absolute top-1/2 -left-1.5 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-white bg-[#0b0b0d] shadow-[0_0_12px_rgb(255_255_255/0.6)]" />
            </div>
          </div>
          <div className="flex shrink-0 items-baseline gap-2 font-display text-sm text-slate-400">
            <span className="text-2xl font-bold text-white tabular-nums">{String(active + 1).padStart(2, "0")}</span>
            <span>/ {String(items.length).padStart(2, "0")}</span>
            {activeKind ? <span className="ml-2 w-24 text-xs font-semibold tracking-wide uppercase transition-colors duration-300" style={{ color: activeKind.tone }}>{activeKind.label}</span> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
