"use client";

import { useEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { THEME_KEY } from "@/lib/theme";

/*
 * The light / dark button for the signed-in pages: the only theme control. The choice lives in this
 * browser (localStorage); until someone clicks it, the page follows the device. lib/theme.ts sets
 * <html data-theme> before paint, and this keeps it in step afterwards.
 *
 * The new theme is revealed by a circle growing out of the button (View Transitions API). Browsers
 * without it, and people who prefer reduced motion, get an instant switch.
 */

type Theme = "light" | "dark";
const EVENT = "umrt:theme";
const REVEAL_MS = 650;
const lightQuery = () => window.matchMedia("(prefers-color-scheme: light)");

function stored(): Theme | null {
  try {
    const c = localStorage.getItem(THEME_KEY);
    return c === "light" || c === "dark" ? c : null;
  } catch {
    return null;
  }
}

const shown = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

function show(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(EVENT));
}

const settle = () => show(stored() ?? (lightQuery().matches ? "light" : "dark"));

function choose(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
  show(theme);
}

function subscribe(onChange: () => void) {
  const mq = lightQuery();
  const onStorage = (e: StorageEvent) => { if (e.key === THEME_KEY) settle(); }; // another tab changed it
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  mq.addEventListener("change", settle);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
    mq.removeEventListener("change", settle);
  };
}

let latest: ViewTransition | null = null;
let target: Theme | null = null; // where a running reveal is heading, so a quick second click turns back

function toggle(button: HTMLButtonElement) {
  const next: Theme = (target ?? shown()) === "dark" ? "light" : "dark";
  if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    choose(next);
    return;
  }
  const r = button.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const end = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const root = document.documentElement;
  root.classList.add("theme-switching"); // colours jump at once under the circle instead of fading
  const vt = document.startViewTransition(() => flushSync(() => choose(next)));
  latest = vt;
  target = next;
  vt.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: REVEAL_MS, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {}); // skipped (e.g. a quick second click): the theme has still changed
  vt.finished.catch(() => {}).finally(() => {
    if (latest !== vt) return;
    root.classList.remove("theme-switching");
    target = null;
  });
}

const SUN = <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></>;
const MOON = <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />;

/** One click: light ↔ dark. Sits in the top bar next to the bell and the account menu. */
export function ThemeButton() {
  // Null on the server and the first client render, so both agree.
  const theme = useSyncExternalStore<Theme | null>(subscribe, shown, () => null);
  useEffect(settle, []); // the device can change while the tab sleeps
  const light = theme === "light";
  return (
    <button
      type="button"
      onClick={(e) => toggle(e.currentTarget)}
      aria-label={light ? "Switch to dark mode" : "Switch to light mode"}
      title={light ? "Dark mode" : "Light mode"}
      className="theme-btn relative grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10 hover:text-white"
    >
      {theme ? (
        <svg key={theme} viewBox="0 0 24 24" className="theme-icon h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{light ? MOON : SUN}</svg>
      ) : null}
    </button>
  );
}
