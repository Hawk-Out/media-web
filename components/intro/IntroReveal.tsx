"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { brand } from "@/lib/brand";
import { INTRO_DONE_EVENT, INTRO_FAILSAFE_MS, INTRO_KEY } from "@/lib/intro";
import GlassIconReveal from "./GlassIconReveal";

/**
 * Opening logo reveal for the landing page: the #UMRT badge comes out of a liquid-glass drop,
 * the glass lets go, and the overlay fades into the Mars scene while the hero text floats in.
 *
 * - Plays once per browser session (sessionStorage), never for people who prefer reduced motion.
 * - Click, tap or any key skips it. A CSS fail-safe clears it even if JavaScript never loads.
 * - The first decision is made by INTRO_BOOT (lib/intro.ts, in the root layout's <head>) before
 *   the page paints, so returning visitors never see the overlay flash.
 * - While it plays, <html> carries `intro-playing`: the hero's float-in animations wait (globals.css)
 *   and the 3D scene holds its first frame (Scene.tsx), so the two WebGL canvases never fight
 *   for the GPU.
 */

const LOGO = "/brand/logo-512.png";
const PRESENT = 2.1; // seconds the glass holds the badge (the whole reveal is this + 1.1 s)
const FADE_MS = 750;

function shouldSkip() {
  try {
    return !!sessionStorage.getItem(INTRO_KEY) || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}
const noopSubscribe = () => () => {};

export default function IntroReveal() {
  // Server and hydration render the overlay; the BOOT script hides it with CSS when it should not
  // play. On client-side navigation this reads sessionStorage straight away, so nothing flashes.
  const skip = useSyncExternalStore(noopSubscribe, shouldSkip, () => false);
  const [phase, setPhase] = useState<"play" | "fade" | "gone">("play");
  const [ready, setReady] = useState(false);
  const ended = useRef(false);

  const finish = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    try {
      sessionStorage.setItem(INTRO_KEY, "1");
    } catch {
      /* private mode: it just plays again next time */
    }
    const html = document.documentElement;
    html.classList.remove("intro-playing");
    window.dispatchEvent(new Event(INTRO_DONE_EVENT));
    setPhase("fade");
    window.setTimeout(() => {
      setPhase("gone");
      html.classList.add("intro-skip");
    }, FADE_MS);
  }, []);

  useEffect(() => {
    // Checked again here (not only through `skip`) because hydration first renders the server's
    // answer: a returning visitor must never get the hero paused, even for one frame.
    if (skip || shouldSkip()) {
      ended.current = true;
      document.documentElement.classList.remove("intro-playing");
      window.dispatchEvent(new Event(INTRO_DONE_EVENT));
      return;
    }
    document.documentElement.classList.add("intro-playing");
    const onKey = () => finish();
    window.addEventListener("keydown", onKey);
    const failsafe = window.setTimeout(finish, INTRO_FAILSAFE_MS);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(failsafe);
      // Leaving the page mid-intro must not leave the hero paused.
      if (!ended.current) {
        document.documentElement.classList.remove("intro-playing");
        window.dispatchEvent(new Event(INTRO_DONE_EVENT));
      }
    };
  }, [skip, finish]);

  if (skip || phase === "gone") return null;

  return (
    <>
      <div
        id="umrt-intro"
        role="presentation"
        onClick={finish}
        className={`fixed inset-0 z-[100] cursor-pointer bg-ink transition-opacity ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:hidden ${phase === "fade" ? "pointer-events-none opacity-0" : "opacity-100"}`}
        style={{ transitionDuration: `${FADE_MS}ms` }}
      >
        <GlassIconReveal
          logo={LOGO}
          label={`${brand.team} logo`}
          look="dark"
          background="#0b0b0d"
          plateColor="#141012"
          originalColors
          loop={false}
          tileSize={300}
          logoScale={0.74}
          finalScale={0.86}
          className="absolute inset-0 h-full w-full"
          tuning={{ present: PRESENT, glide: 1.9, startZoom: 1.7, halo: 0.8, sheen: 1, lightTurn: 1.1 }}
          onReady={() => setReady(true)}
          onDone={() => window.setTimeout(finish, 350)}
        />

        {/* Soft Mars glow behind the glass, so the dark backdrop matches the sunset scene that follows. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_28rem_at_50%_62%,rgb(226_113_31/0.16),transparent_70%)]" />

        <p
          aria-hidden
          className={`intro-caption pointer-events-none absolute inset-x-0 top-[calc(50%_+_min(25vw,25vh,150px)_+_8px)] text-center font-display text-sm font-semibold tracking-[0.45em] text-mars-300/90 uppercase ${ready ? "intro-caption-in" : "opacity-0"}`}
          style={{ animationDelay: `${Math.round(PRESENT * 1000) - 300}ms` }}
        >
          {brand.team}
          <span className="mt-2 block text-[10px] tracking-[0.6em] text-slate-400">{brand.unit}</span>
        </p>

        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); finish(); }}
          className="absolute right-5 bottom-5 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium tracking-wide text-slate-300 transition hover:border-white/30 hover:text-white"
        >
          Skip intro
        </button>
      </div>
    </>
  );
}
