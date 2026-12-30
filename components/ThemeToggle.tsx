"use client";

import { useEffect, useSyncExternalStore } from "react";
import { THEME_KEY, type ThemeChoice } from "@/lib/theme";

/*
 * Light / dark switch for the signed-in pages. The choice lives in this browser (localStorage);
 * none stored means "follow the device". lib/theme.ts sets <html data-theme> before paint, and
 * this keeps it in step afterwards.
 */

const EVENT = "umrt:theme";
const lightQuery = () => window.matchMedia("(prefers-color-scheme: light)");

function readChoice(): ThemeChoice {
  try {
    const c = localStorage.getItem(THEME_KEY);
    return c === "light" || c === "dark" ? c : "device";
  } catch {
    return "device";
  }
}

function apply(choice: ThemeChoice) {
  const light = choice === "light" || (choice === "device" && lightQuery().matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
}

function setChoice(choice: ThemeChoice) {
  try {
    if (choice === "device") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {}
  apply(choice);
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  const mq = lightQuery();
  const onStorage = (e: StorageEvent) => { if (e.key === THEME_KEY) { apply(readChoice()); onChange(); } };
  const onDevice = () => { if (readChoice() === "device") { apply("device"); onChange(); } };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage); // another tab changed it
  mq.addEventListener("change", onDevice);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
    mq.removeEventListener("change", onDevice);
  };
}

/** [choice, whether the page is light right now]. Null on the server and the first client render. */
function useTheme(): [ThemeChoice, boolean] | null {
  const snap = useSyncExternalStore(
    subscribe,
    () => `${readChoice()}|${document.documentElement.dataset.theme === "light" ? 1 : 0}`,
    () => null,
  );
  // The device can change while the tab sleeps: settle once on mount.
  useEffect(() => {
    apply(readChoice());
    window.dispatchEvent(new Event(EVENT));
  }, []);
  if (!snap) return null;
  const [c, l] = snap.split("|");
  return [c as ThemeChoice, l === "1"];
}

const SUN = <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></>;
const MOON = <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />;
const DEVICE = <><rect x="3" y="4.5" width="18" height="12" rx="2" /><path d="M8.5 20h7M12 16.5V20" /></>;

const icon = (d: React.ReactNode, cls = "h-4 w-4") => (
  <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);

/** One click: light ↔ dark. Sits in the top bar next to the account menu. */
export function ThemeButton() {
  const t = useTheme();
  const light = t?.[1] ?? false;
  return (
    <button
      type="button"
      onClick={() => setChoice(light ? "dark" : "light")}
      aria-label={light ? "Switch to dark mode" : "Switch to light mode"}
      title={light ? "Dark mode" : "Light mode"}
      className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
    >
      {/* Empty until mounted, so the server and the first render agree. */}
      {t ? icon(light ? MOON : SUN) : <span className="h-4 w-4" />}
    </button>
  );
}

const OPTIONS: { value: ThemeChoice; label: string; d: React.ReactNode }[] = [
  { value: "device", label: "Device", d: DEVICE },
  { value: "light", label: "Light", d: SUN },
  { value: "dark", label: "Dark", d: MOON },
];

/** Device · Light · Dark, for the account menu. */
export function ThemePicker() {
  const t = useTheme();
  return (
    <div className="px-2 py-1.5">
      <p className="mb-1.5 text-xs font-medium tracking-wide text-slate-400 uppercase">Theme</p>
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1 ring-1 ring-white/10">
        {OPTIONS.map((o) => {
          const on = t?.[0] === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setChoice(o.value)}
              className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-xs font-medium transition ${on ? "bg-white/15 text-white shadow-sm" : "text-slate-400 hover:text-white"}`}
            >
              {icon(o.d, "h-3.5 w-3.5")}{o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
