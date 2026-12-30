"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { MemberTag } from "@prisma/client";
import { logout } from "@/app/actions/auth";
import Avatar from "@/components/Avatar";
import RoleChip from "@/components/RoleChip";
import { ThemePicker } from "@/components/ThemeToggle";

/** The avatar and role chip in the top bar. A click opens Profile, Password and Sign out. */
export default function UserMenu({ name, email, avatarUrl, role, isUser }: {
  name: string;
  email: string | null;
  avatarUrl: string | null;
  role: MemberTag | "GUEST" | null;
  isUser: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${name}`}
        className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pr-2 pl-1 transition hover:border-white/25 hover:bg-white/10"
      >
        <Avatar name={name} src={avatarUrl} className="h-7 w-7" textClass="text-[11px]" />
        <RoleChip role={role} />
        <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
      </button>

      <div
        role="menu"
        className={`absolute right-0 z-50 mt-2 w-60 origin-top-right rounded-2xl border border-white/10 bg-(--surface-pop)/95 p-2 shadow-[0_24px_60px_-16px_rgb(0_0_0/0.9)] backdrop-blur-xl transition-[opacity,scale,translate,visibility] duration-200 ease-out ${open ? "visible translate-y-0 scale-100 opacity-100" : "invisible -translate-y-1 scale-95 opacity-0"}`}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-2 pt-1 pb-3">
          <Avatar name={name} src={avatarUrl} className="h-10 w-10" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{name}</p>
            {email ? <p className="truncate text-xs text-slate-400">{email}</p> : null}
          </div>
        </div>
        <div className="border-b border-white/10 py-1">
          <ThemePicker />
        </div>
        <div className="py-1 text-sm">
          {isUser ? (
            <>
              <Link role="menuitem" href="/profile" onClick={() => setOpen(false)} className="block rounded-lg px-2 py-1.5 text-slate-200 transition hover:bg-white/10">My profile</Link>
            </>
          ) : null}
          <form action={logout}>
            <button role="menuitem" className="block w-full rounded-lg px-2 py-1.5 text-left text-rose-200 transition hover:bg-rose-500/15">Sign out</button>
          </form>
        </div>
      </div>
    </div>
  );
}
