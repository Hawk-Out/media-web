import { demoLogin } from "@/app/actions/auth";
import { DEMO_ACCOUNTS, DEMO_GUEST_USERNAME, DEMO_PASSWORD, demoMode } from "@/lib/demo";

/** Demo mode only: one-click sign-in buttons for the ready-made accounts. */
export default function DemoAccounts() {
  if (!demoMode()) return null;
  return (
    <div className="card demo-card mb-4 space-y-3 border-sky-400/30! bg-sky-500/10! p-4!">
      <div>
        <p className="flex items-center gap-2 text-sm font-semibold text-sky-100">
          <span className="rounded-full border border-sky-400/40 bg-sky-500/20 px-2 py-0.5 text-[10px] tracking-wide uppercase">Demo</span>
          Try it with a sample account
        </p>
        <p className="mt-1 text-xs text-slate-300">Sample data only. Nothing is saved to your database and no emails go out.</p>
      </div>
      <div className="grid gap-1.5">
        {DEMO_ACCOUNTS.map((a) => (
          <form key={a.role} action={demoLogin}>
            <input type="hidden" name="role" value={a.role} />
            <button className="group flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 text-left transition hover:border-sky-300/50 hover:bg-black/40">
              <span>
                <span className="block text-sm font-semibold text-white">Enter as {a.label}</span>
                <span className="block text-xs text-slate-400">{a.note}</span>
              </span>
              <span className="text-sky-200 transition group-hover:translate-x-0.5" aria-hidden>→</span>
            </button>
          </form>
        ))}
      </div>
      <p className="text-xs text-slate-400">
        Or sign in with a password: {DEMO_ACCOUNTS.filter((a) => a.email).map((a, i) => (
          <span key={a.role}>{i ? ", " : ""}<span className="text-slate-200">{a.email}</span></span>
        ))}, all with password <span className="text-slate-200">{DEMO_PASSWORD}</span>. SAR guest: <span className="text-slate-200">{DEMO_GUEST_USERNAME}</span>, same password. Admin: <span className="text-slate-200">admin</span> / <span className="text-slate-200">{DEMO_PASSWORD}</span> on the Admin sign-in page.
      </p>
    </div>
  );
}
