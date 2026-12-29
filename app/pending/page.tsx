import { redirect } from "next/navigation";
import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import AuthShell from "@/components/AuthShell";

/** Shown to people who signed up and verified their email but aren't approved yet (and to
 *  turned-off or rejected accounts). Nothing to do here but wait: the approval email says
 *  what comes next. */
export default async function PendingPage() {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (v.kind !== "user" || v.user.status === "APPROVED") redirect("/");
  if (v.user.status === "PENDING" && !v.user.emailVerifiedAt) redirect(`/signup?step=code&email=${encodeURIComponent(v.user.email)}`);
  const closed = v.user.status === "DISABLED" || v.user.status === "REJECTED";

  const signOut = (
    <form action={logout}>
      <button className="underline underline-offset-4 transition hover:text-white">Sign out</button>
    </form>
  );
  const home = <Link href="/welcome" className="btn w-full justify-center">Go to the home page</Link>;

  if (closed) {
    return (
      <AuthShell title={v.user.status === "DISABLED" ? "Account turned off" : "Request not approved"} subtitle="You can't use the site with this account. Please talk to the admin." footer={signOut}>
        {home}
      </AuthShell>
    );
  }

  const steps: { label: string; state: "done" | "now" | "next" }[] = [
    { label: "Email verified", state: "done" },
    { label: "The admin checks who you are and gives you a role", state: "now" },
    { label: "You get an email, then sign in with your email and password", state: "next" },
  ];

  return (
    <AuthShell
      title="Waiting for approval"
      subtitle={<>Thanks for signing up{v.user.name ? `, ${v.user.name.split(" ")[0]}` : ""}. We&apos;ll email <strong className="text-slate-200">{v.user.email}</strong> as soon as you&apos;re approved.</>}
      footer={signOut}
    >
      <div className="grid gap-5">
        <div className="flex items-center gap-3 rounded-2xl bg-amber-400/10 px-4 py-3 ring-1 ring-amber-300/25">
          <span className="relative flex h-2.5 w-2.5" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-300 opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-300" />
          </span>
          <span className="text-sm font-semibold text-amber-100">Waiting for the admin</span>
        </div>

        <ol className="grid gap-3">
          {steps.map((s) => (
            <li key={s.label} className="flex items-start gap-3 text-sm">
              <span
                aria-hidden
                className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ring-1 ${
                  s.state === "done" ? "bg-emerald-500/20 text-emerald-200 ring-emerald-400/40"
                  : s.state === "now" ? "bg-amber-400/15 text-amber-200 ring-amber-300/40"
                  : "text-slate-500 ring-white/15"}`}
              >
                {s.state === "done" ? "✓" : s.state === "now" ? "•" : ""}
              </span>
              <span className={s.state === "next" ? "text-slate-400" : "text-slate-200"}>
                {s.label}
                <span className="sr-only">{s.state === "done" ? " (done)" : s.state === "now" ? " (in progress)" : " (next)"}</span>
              </span>
            </li>
          ))}
        </ol>

        {home}
      </div>
    </AuthShell>
  );
}
