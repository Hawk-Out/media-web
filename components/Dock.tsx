"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/*
 * The page dock, after the LEAF dashboard: a dark pill of icons down the left on big screens and
 * along the bottom on phones, with a label on hover, a dot under the page you're on and a thin
 * progress bar across the top while the next page loads. Alt + 1…7 opens the pages.
 * Every page is prefetched, so a click usually lands at once and fades in (app/template.tsx).
 */

export type DockLink = { href: string; label: string; icon: keyof typeof ICONS; badge?: number };

const ICONS = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h5v-6h4v6h5V9.5" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17" /><path d="M8 14h3v3H8z" fill="currentColor" stroke="none" /></>,
  people: <><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 5.2a3.3 3.3 0 0 1 0 6.5M18 14.2a6 6 0 0 1 3.5 5.8" /></>,
  tasks: <><rect x="4" y="3.5" width="16" height="17" rx="3" /><path d="m8 9 1.6 1.6L13 7.5M8 15.5l1.6 1.6L13 14" /><path d="M15.5 9.5h1.5M15.5 16h1.5" /></>,
  box: <><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></>,
  chat: <><path d="M4 5.5h16v10H9l-5 4z" /><path d="M8.5 9.5h7M8.5 12.5h4" /></>,
  film: <><rect x="3.5" y="6" width="12" height="12" rx="2.5" /><path d="m15.5 10.5 5-3v9l-5-3z" /><circle cx="9.5" cy="12" r="2" /></>,
};

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

export default function Dock({ links }: { links: DockLink[] }) {
  const path = usePathname();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [pressed, setPressed] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A page arrived: finish the progress bar.
  useEffect(() => {
    setLoading(false);
    setPressed(null);
    if (timer.current) clearTimeout(timer.current);
  }, [path]);

  // Any click on a link to another page inside the site starts the bar, from the dock or anywhere else.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      if (url.pathname.startsWith("/export") || url.pathname.startsWith("/needed/export")) return;
      setLoading(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setLoading(false), 6000); // never leave it hanging
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || typing(e.target)) return;
      const n = /^Digit([1-9])$/.exec(e.code);
      const l = n ? links[Number(n[1]) - 1] : undefined;
      if (l) {
        e.preventDefault();
        setLoading(true);
        router.push(l.href);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [links, router]);

  return (
    <>
      <div aria-hidden className={`umrt-progress ${loading ? "is-loading" : "is-done"}`} />
      <div className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center px-3 lg:inset-x-auto lg:top-0 lg:bottom-0 lg:left-5 lg:items-center lg:px-0">
        <nav aria-label="Pages" className="umrt-dock animate-dock-in flex max-w-full gap-1 overflow-x-auto rounded-full p-1.5 [scrollbar-width:none] lg:flex-col lg:overflow-visible lg:p-2">
          {links.map((l, i) => {
            const active = isActive(path, l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-label={l.label}
                aria-keyshortcuts={`Alt+${i + 1}`}
                aria-current={active ? "page" : undefined}
                onClick={() => setPressed(l.href)}
                className={`umrt-dock-btn group ${pressed === l.href ? "is-pressed" : ""}`}
              >
                <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[l.icon]}</svg>
                {l.badge ? <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-mars-500 px-1 text-[10px] font-bold text-[#0b0b0d]">{l.badge > 9 ? "9+" : l.badge}</span> : null}
                <span role="tooltip" className="umrt-tip">
                  {l.label}
                  <kbd className="ml-2 hidden rounded bg-[rgb(255_255_255/0.1)] px-1 text-[10px] text-[#cbd5e1] lg:inline">Alt {i + 1}</kbd>
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
