import type { MemberTag } from "@prisma/client";
import { tagLabel } from "@/lib/labels";

const TONE: Record<MemberTag, string> = {
  TEAM_LEAD: "bg-mars-500/20 text-mars-100 ring-mars-400/40",
  MEMBER: "bg-white/10 text-slate-200 ring-white/15",
  ASSOCIATE_MEMBER: "bg-emerald-500/15 text-emerald-100 ring-emerald-400/30",
  INTERN: "bg-sky-500/15 text-sky-100 ring-sky-400/30",
};

/** Small role chip. `role` null means the separate Admin account, "GUEST" a SAR guest. */
export default function RoleChip({ role, className = "" }: { role: MemberTag | "GUEST" | null; className?: string }) {
  if (!role) {
    return (
      <span className={`inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-100 ring-1 ring-amber-300/40 ${className}`}>
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z" /></svg>
        Admin
      </span>
    );
  }
  if (role === "GUEST") {
    return <span className={`inline-flex items-center rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-100 ring-1 ring-violet-400/30 ${className}`}>SAR guest</span>;
  }
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${TONE[role]} ${className}`}>{tagLabel(role)}</span>;
}
