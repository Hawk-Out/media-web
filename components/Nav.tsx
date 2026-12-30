import Link from "next/link";
import { brand } from "@/lib/brand";
import Logo from "@/components/Logo";
import { demoMode } from "@/lib/demo";
import type { Viewer } from "@/lib/auth";
import UserMenu from "@/components/UserMenu";
import { ThemeButton } from "@/components/ThemeToggle";
import Dock, { type DockLink } from "@/components/Dock";

/** The signed-in frame: the dock (left on big screens, bottom on phones) and a slim header with the badge and your account. */
export default function Nav({ viewer, badges = {} }: { viewer: Viewer; badges?: Partial<Record<string, number>> }) {
  const user = viewer.kind === "user" ? viewer.user : null;
  const guest = viewer.kind === "guest"; // leaders of other sub-teams: the SAR section only
  const home = guest ? "/sar" : "/";
  const sar: DockLink = { href: "/sar", label: "SAR shoots", icon: "film" };
  const links: DockLink[] = guest ? [sar] : [
    { href: "/", label: "Dashboard", icon: "home" },
    { href: "/events", label: "Tests & shoots", icon: "calendar" },
    sar,
    { href: "/members", label: "Members", icon: "people", badge: badges["/members"] },
    { href: "/tasks", label: "Tasks", icon: "tasks", badge: badges["/tasks"] },
    { href: "/components", label: "Components", icon: "box", badge: badges["/components"] },
    { href: "/complaints", label: "Complaints", icon: "chat", badge: badges["/complaints"] },
  ];
  return (
    <>
      <div className="umrt-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true"><i /><i /><i /></div>
      <Dock links={links} />
      <header className="animate-header-in mx-auto flex max-w-6xl items-center gap-3 px-4 pt-4 pb-2 sm:px-6 lg:pt-6">
        <Link href={home} className="flex min-w-0 items-center gap-2.5 font-display font-semibold text-white" aria-label={`${brand.short} ${guest ? "SAR shoots" : "dashboard"}`}>
          <Logo className="h-10 w-10 ring-1 ring-white/15" />
          <span className="grid min-w-0 leading-tight">
            <b className="truncate text-[17px] font-bold tracking-tight">{brand.short} {brand.unit}</b>
            <small className="truncate text-xs font-medium text-slate-400">{brand.team}</small>
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {demoMode() ? <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-sky-200 uppercase" title="Demo mode: sample data, nothing is saved to your database">Demo</span> : null}
          <ThemeButton />
          <UserMenu
            name={viewer.name}
            email={user?.email ?? null}
            avatarUrl={user?.avatarUrl ?? null}
            role={guest ? "GUEST" : user?.tag ?? null}
            isUser={!!user}
          />
        </div>
      </header>
    </>
  );
}
