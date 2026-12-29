import Link from "next/link";
import { brand } from "@/lib/brand";
import Logo from "@/components/Logo";
import SplitFlap from "@/components/auth/SplitFlap";

/*
 * The sign-in frame, after the LEAF sign-in page: a hero on the left (the #UMRT badge, a big line,
 * a departure-board word and a few chips, with red Mars dust drifting down) and a glass panel on
 * the right with a Sign in / Sign up switch. Used by sign in, sign up, the email code, password
 * reset, waiting for approval and the admin sign-in.
 */

const DUST = Array.from({ length: 16 }, (_, i) => ({
  x: (i * 73) % 100,
  d: 10 + ((i * 37) % 9),
  s: 6 + ((i * 11) % 14),
  delay: -((i * 1.7) % 12),
  c: ["#f7941d", "#e2711f", "#c2417f", "#ffb766"][i % 4],
  shape: i % 3,
}));

function MarsDust() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {DUST.map((p, i) => (
        <svg key={i} viewBox="0 0 24 24" width={p.s} height={p.s} className="absolute top-0 opacity-70 motion-reduce:hidden" style={{ left: `${p.x}%`, animation: `umrt-fall ${p.d}s linear ${p.delay}s infinite` }}>
          {p.shape === 0 ? <circle cx="12" cy="12" r="9" fill={p.c} />
            : p.shape === 1 ? <path d="M4 15 9 4l11 3 0 10-9 4Z" fill={p.c} />
            : <path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6Z" fill={p.c} />}
        </svg>
      ))}
    </div>
  );
}

const CHIPS: [string, string][] = [
  ["Tests", "bg-sky-500/15 text-sky-100 ring-sky-400/30"],
  ["Shoots", "bg-mars-500/20 text-mars-100 ring-mars-400/40"],
  ["Task review", "bg-amber-500/15 text-amber-100 ring-amber-400/35"],
  ["Gear requests", "bg-dusk/20 text-pink-100 ring-dusk/40"],
];

const FEATURES = [
  { title: "Calendar", body: "Every test and shoot, with who's coming.", icon: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17" /></> },
  { title: "Your tasks", body: "Hand in edits, get feedback, get approved.", icon: <><rect x="4" y="3.5" width="16" height="17" rx="3" /><path d="m8 9 1.6 1.6L13 7.5M8 15.5l1.6 1.6L13 14" /></> },
  { title: "Gear", body: "See what we have and ask for what we need.", icon: <><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></> },
];

export default function AuthShell({ title, subtitle, children, footer, tab }: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Shows the Sign in / Sign up switch with this side picked. */
  tab?: "in" | "up";
}) {
  return (
    <div className="relative isolate grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="umrt-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true"><i /><i /><i /></div>

      {/* hero */}
      <section className="relative flex flex-col justify-between gap-8 overflow-hidden p-6 sm:p-10 lg:p-14">
        {/* Aurion, faint, fading into the page */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-[1] bg-[url('/brand/aurion.jpg')] bg-cover bg-center opacity-[0.16] [mask-image:radial-gradient(ellipse_at_70%_60%,black_10%,transparent_70%)]" />
        <MarsDust />
        <div className="auth-rise relative flex items-center justify-between gap-3">
          <Link href="/welcome" className="group flex items-center gap-3">
            <span className="auth-orbit relative grid h-14 w-14 place-items-center">
              <Logo className="h-12 w-12 ring-1 ring-white/15 transition duration-500 group-hover:rotate-[-8deg]" />
            </span>
            <span className="leading-tight">
              <b className="font-display text-[18px] text-white">{brand.short} {brand.unit}</b>
              <span className="block text-[13px] text-slate-400">{brand.team}</span>
            </span>
          </Link>
          <Link href="/welcome" className="text-sm text-slate-400 transition hover:text-white">← Home</Link>
        </div>

        <div className="relative grid gap-6">
          <h1 className="auth-rise max-w-xl font-display text-[clamp(34px,5vw,60px)] leading-[1.02] font-extrabold tracking-[-0.035em] text-white" style={{ animationDelay: "100ms" }}>
            One place for the whole <span className="gradient-text">{brand.short}</span> media crew.
          </h1>
          <p className="auth-fade max-w-lg text-[16px] text-slate-300" style={{ animationDelay: "350ms" }}>
            Plan shoots around rover tests, hand in your edits, track who showed up and ask for the gear you need.
          </p>
          <div className="auth-rise" style={{ animationDelay: "500ms" }}>
            <SplitFlap words={["SHOOTS", "TESTS", "TASKS", "REVIEWS", "GEAR", brand.rover.toUpperCase(), brand.short]} />
          </div>
          <div className="flex flex-wrap gap-2">
            {CHIPS.map(([t, c], i) => (
              <span key={t} className={`auth-pop inline-flex h-8 items-center rounded-full px-3 text-[12.5px] font-semibold ring-1 ${c}`} style={{ animationDelay: `${700 + i * 80}ms` }}>{t}</span>
            ))}
          </div>
          <div className="grid max-w-xl gap-3 sm:grid-cols-3">
            {FEATURES.map((f, i) => (
              <div key={f.title} className="auth-rise auth-feature" style={{ animationDelay: `${950 + i * 110}ms` }}>
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-mars-500/15 text-mars-200 ring-1 ring-mars-400/30">
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{f.icon}</svg>
                </span>
                <b className="mt-3 block text-[13.5px] text-white">{f.title}</b>
                <span className="mt-0.5 block text-[12px] leading-snug text-slate-400">{f.body}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-[12px] text-slate-500">{brand.hashtag} · {brand.team}</p>
      </section>

      {/* form */}
      <section className="flex items-center justify-center p-4 pb-10 sm:p-8">
        <div className="auth-pane w-full max-w-[440px] p-6 sm:p-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="mb-1 text-[11px] font-bold tracking-[0.22em] text-mars-300/90 uppercase">{brand.short} · {tab === "up" ? "Join" : tab === "in" ? "Sign in" : brand.unit}</p>
              <h2 className="font-display text-[24px] font-extrabold tracking-[-0.02em] text-white">{title}</h2>
            </div>
            {tab ? (
              <nav aria-label="Sign in or sign up" className="relative inline-flex rounded-full bg-white/[0.06] p-[3px] ring-1 ring-white/10">
                <span aria-hidden className={`absolute top-[3px] bottom-[3px] w-[calc(50%-3px)] rounded-full bg-white/15 shadow-[0_2px_8px_rgb(0_0_0/0.35)] transition-[left] duration-300 ${tab === "in" ? "left-[3px]" : "left-1/2"}`} />
                <Link href="/login" aria-current={tab === "in" ? "page" : undefined} className={`relative z-[1] inline-flex h-7 w-20 items-center justify-center rounded-full text-xs font-semibold transition-colors ${tab === "in" ? "text-white" : "text-slate-400 hover:text-white"}`}>Sign in</Link>
                <Link href="/signup" aria-current={tab === "up" ? "page" : undefined} className={`relative z-[1] inline-flex h-7 w-20 items-center justify-center rounded-full text-xs font-semibold transition-colors ${tab === "up" ? "text-white" : "text-slate-400 hover:text-white"}`}>Sign up</Link>
              </nav>
            ) : null}
          </div>
          {subtitle ? <p className="mb-5 text-sm text-slate-300">{subtitle}</p> : null}
          <div className="auth-body">{children}</div>
          {footer ? <div className="mt-6 text-center text-[12.5px] text-slate-400">{footer}</div> : null}
        </div>
      </section>
    </div>
  );
}
