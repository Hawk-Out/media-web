"use client";

import { useEffect } from "react";

/**
 * Smooth, eased mouse-wheel scrolling for the landing page (desktop mice and trackpads only).
 * A wheel notch normally jumps ~100 px in one frame, which makes the pinned work slider, the
 * camera orbit and the reveals stutter. Here each notch moves a target and the page glides to it.
 *
 * Left alone: touch screens, people who prefer reduced motion, pinch-zoom (Ctrl + wheel),
 * sideways scrolling, scroll areas inside the page, the keyboard and the scrollbar.
 * In-page links (href="#…") glide to their section too.
 */
export default function SmoothScroll() {
  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine) and (min-width: 768px)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduce) return;

    const html = document.documentElement;
    html.classList.add("smooth-scroll");

    const RATE = 9; // higher = snappier. 9 per second settles a notch in about a third of a second.
    let target = window.scrollY;
    let current = window.scrollY;
    let raf = 0;
    let last = 0;

    const maxScroll = () => Math.max(0, html.scrollHeight - window.innerHeight);
    const clamp = (v: number) => Math.min(maxScroll(), Math.max(0, v));

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      current += (target - current) * (1 - Math.exp(-RATE * dt));
      if (Math.abs(target - current) < 0.4) current = target;
      window.scrollTo(0, current);
      raf = current !== target ? requestAnimationFrame(tick) : 0;
    };
    const run = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const halt = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      target = current = window.scrollY;
    };

    // True when an element under the pointer can still scroll in this direction itself.
    const innerScroller = (start: EventTarget | null, dy: number) => {
      let el = start instanceof Element ? start : null;
      while (el && el !== document.body && el !== html) {
        const { overflowY } = getComputedStyle(el);
        if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight + 1) {
          if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
          if (dy < 0 && el.scrollTop > 0) return true;
        }
        el = el.parentElement;
      }
      return false;
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return; // zoom gestures
      if (html.classList.contains("intro-playing")) return; // the page is locked under the logo intro
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // sideways: leave it to the browser
      if (innerScroller(e.target, e.deltaY)) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight * 0.9 : 1;
      if (!raf) target = current = window.scrollY; // pick up wherever the page is now
      target = clamp(target + e.deltaY * unit);
      run();
    };

    // Keyboard, scrollbar, find-in-page: let them take over at once.
    const onScroll = () => {
      if (!raf) target = current = window.scrollY;
    };
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) halt();
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href^='#']") as HTMLAnchorElement | null;
      if (!a) return;
      const id = decodeURIComponent(a.getAttribute("href")!.slice(1));
      const el = id ? document.getElementById(id) : null;
      if (!el) return;
      e.preventDefault();
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      if (!raf) target = current = window.scrollY;
      target = clamp(el.getBoundingClientRect().top + window.scrollY - margin);
      history.replaceState(null, "", `#${id}`);
      run();
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", halt, { passive: true });
    document.addEventListener("click", onClick);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      html.classList.remove("smooth-scroll");
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", halt);
      document.removeEventListener("click", onClick);
    };
  }, []);

  return null;
}
