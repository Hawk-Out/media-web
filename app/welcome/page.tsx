/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { Metadata } from "next";
import { brand } from "@/lib/brand";
import { env } from "@/lib/env";
import { getViewer } from "@/lib/auth";
import { SHOWCASE_TYPES } from "@/lib/labels";
import Scene from "@/components/three/LazyScene";
import Reveal from "@/components/Reveal";
import Logo from "@/components/Logo";
import TornFooter from "@/components/TornFooter";
import Social from "@/components/Social";
import FancyLink from "@/components/FancyLink";
import WorkSlider from "@/components/WorkSlider";
import IntroReveal from "@/components/intro/IntroReveal";
import SmoothScroll from "@/components/SmoothScroll";
import { TOPICS, WORK } from "@/lib/work";

export const metadata: Metadata = { title: "Welcome" };

// Full-width backdrop behind a section, so text stays readable over the 3D scene.
const BLEED_X = "relative before:pointer-events-none before:absolute before:left-1/2 before:-z-[5] before:w-screen before:-translate-x-1/2";
const BLEED = `${BLEED_X} before:inset-y-0`;

const FEATURES: { title: string; body: string; icon: React.ReactNode }[] = [
  {
    title: "Shoot & test calendar",
    body: "Reels, 2-minute robotics films, documentation days and rover tests on one month view, synced to the team Google Calendar.",
    icon: <path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />,
  },
  {
    title: "Crew attendance & ratings",
    body: "Leads mark who made it to the shoot and leave scores with notes. Everyone can follow their own progress.",
    icon: <path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3Z" />,
  },
  {
    title: "Edits & tasks",
    body: "Hand out cuts, captions and uploads with due dates. People submit their work, and a lead approves it or asks for changes.",
    icon: <path d="M9 11l3 3 8-8M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11" />,
  },
  {
    title: "Gear shelf",
    body: "A searchable photo library of every camera, lens, light, mic and rover part the team owns.",
    icon: <path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm8 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />,
  },
  {
    title: "Gear requests",
    body: "Ask for the gear you need with a reason and a price. Leads approve it, mark it bought and add it to the shelf.",
    icon: <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2M9 20h.01M17 20h.01" />,
  },
  {
    title: "Anonymous complaints",
    body: "Raise a problem and the leads sort it out. Nothing that points to you is saved, so not even the admin can see who sent it.",
    icon: <path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z" />,
  },
];

const STEPS = [
  { n: "01", title: "Sign up", body: "Use your varsity email, phone and a password, then type the 6-digit code we email you." },
  { n: "02", title: "Get approved", body: "The admin checks who you are, gives you your role and lets you in." },
  { n: "03", title: "Roll camera", body: "See what's coming up, pick up your edits and show up to the next shoot." },
];

export default async function WelcomePage() {
  const viewer = await getViewer();
  const signedIn = !!viewer;
  const primary = signedIn ? { href: "/", label: "Open dashboard" } : { href: "/signup", label: "Join the team" };
  const shoots = SHOWCASE_TYPES.filter((t) => t.kind === "Shoot");
  const tests = SHOWCASE_TYPES.filter((t) => t.kind === "Test");

  return (
    <div className="relative">
      <IntroReveal />
      <SmoothScroll />
      <Scene variant="hero" />

      {!signedIn ? (
        <header className="animate-float-in flex items-center justify-between py-2">
          <Link href="/welcome" className="flex items-center gap-3 font-display font-semibold text-white">
            <Logo className="h-10 w-10" />
            <span className="leading-tight">{brand.short}<span className="block text-[10px] font-medium tracking-[0.25em] text-mars-400 uppercase">{brand.unit}</span></span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/admin-login" className="hidden text-sm text-slate-300 transition hover:text-white sm:inline">Admin</Link>
            <FancyLink href="/login" label="Sign in" hoverLabel="Let's go" />
          </div>
        </header>
      ) : null}

      {/* Hero */}
      <section className={`${BLEED_X} before:-top-24 before:bottom-0 flex min-h-[calc(100svh-5rem)] flex-col justify-end pb-14 before:bg-gradient-to-t before:from-ink/95 before:via-ink/40 before:to-transparent lg:justify-center lg:pb-0 lg:before:bg-gradient-to-r lg:before:from-ink/85 lg:before:via-ink/35`}>
        <div className="max-w-xl">
          <p className="animate-float-in mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3 py-1 text-xs font-medium tracking-wide text-slate-200 backdrop-blur" style={{ animationDelay: "100ms" }}>
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
            </span>
            REC · {brand.team} · {brand.unit}
          </p>
          <h1 className="animate-float-in font-display text-5xl leading-[1.02] font-bold tracking-tight text-white [text-shadow:0_4px_30px_rgb(0_0_0/0.5)] sm:text-6xl lg:text-7xl" style={{ animationDelay: "200ms" }}>
            Every shoot. Every test.{" "}
            <span className="gradient-text animate-shimmer [text-shadow:none]">One mission control.</span>
          </h1>
          <p className="animate-float-in mt-6 max-w-md text-lg text-slate-200" style={{ animationDelay: "350ms" }}>
            The private hub for the {brand.short} media crew. Plan shoots around rover tests, track who showed up, hand out edits and keep the gear shelf in order.
          </p>
          <div className="animate-float-in mt-8 flex flex-wrap gap-3" style={{ animationDelay: "500ms" }}>
            <Link href={primary.href} className="btn px-6 py-3 text-base">
              {primary.label}
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
            </Link>
            <a href="#work" className="btn-secondary px-6 py-3 text-base backdrop-blur">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M8 5v14l11-7L8 5Z" /></svg>
              Watch our work
            </a>
          </div>
          <div className="animate-float-in mt-10 flex flex-wrap items-center gap-4" style={{ animationDelay: "650ms" }}>
            <span className="font-display text-sm font-semibold tracking-[0.3em] text-mars-300/80">FOLLOW {brand.hashtag}</span>
            <Social />
          </div>
        </div>
      </section>

      {/* Topic strip */}
      <div className="relative left-1/2 w-screen -translate-x-1/2 overflow-hidden border-y border-white/10 bg-ink/90 py-4" aria-label="Topics we cover">
        <div className="animate-marquee flex w-max gap-8 will-change-transform font-display text-lg font-semibold whitespace-nowrap text-slate-300">
          {[...TOPICS, ...TOPICS].map((t, i) => (
            <span key={i} aria-hidden={i >= TOPICS.length} className="flex items-center gap-8">
              {t}<span className="h-2 w-2 rotate-45 bg-mars-500" />
            </span>
          ))}
        </div>
      </div>

      <div className={`${BLEED_X} before:top-0 before:-bottom-16 before:bg-gradient-to-b before:from-ink/90 before:via-ink/95 before:to-ink`}>
        {/* Meet the rover */}
        <section id="rover" className="scroll-mt-24 grid items-center gap-10 py-24 lg:grid-cols-[1.25fr_1fr]">
          <Reveal>
            <figure className="group relative overflow-hidden rounded-3xl border border-white/10 shadow-[0_30px_80px_-20px_rgb(226_113_31/0.45)]">
              <img src="/brand/aurion.jpg" alt={`${brand.rover}, the ${brand.team} rover, at sunset`} width={1080} height={603}
                className="aspect-[16/9] w-full object-cover transition duration-[1.2s] ease-out group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <figcaption className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-3 py-1 text-xs font-medium text-slate-100 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-mars-400" /> {brand.rover} · field test
              </figcaption>
            </figure>
          </Reveal>
          <Reveal delay={120}>
            <p className="text-sm font-semibold tracking-widest text-mars-400 uppercase">Meet the star</p>
            <h2 className="mt-2 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">{brand.rover}</h2>
            <p className="mt-4 text-slate-300">
              Our rover is the subject of almost everything we film. Every reel, every 2-minute robotics film and every documentation day
              is planned around its tests, so the calendar keeps both in one place.
            </p>
            <div className="mt-6 space-y-3">
              <div>
                <p className="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">We shoot</p>
                <div className="flex flex-wrap gap-2">
                  {shoots.map((t) => <span key={t.value} className="badge flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${t.color}`} />{t.label}</span>)}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">Around</p>
                <div className="flex flex-wrap gap-2">
                  {tests.map((t) => <span key={t.value} className="badge flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${t.color}`} />{t.label}</span>)}
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Glass slider of our videos */}
        <WorkSlider items={WORK} />

        {/* Features */}
        <section id="features" className="scroll-mt-24 py-24">
          <Reveal>
            <p className="text-sm font-semibold tracking-widest text-mars-400 uppercase">What&apos;s inside</p>
            <h2 className="mt-2 max-w-2xl font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Everything the media crew juggles, in one place.
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i * 80}>
                <div className="card group h-full transition duration-300 hover:-translate-y-1 hover:border-mars-400/40 hover:bg-white/[0.06]">
                  <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-mars-500/15 ring-1 ring-mars-400/25 transition group-hover:bg-mars-500/25">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 text-mars-300" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{f.icon}</svg>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* How joining works */}
        <section className="py-24">
          <Reveal>
            <p className="text-sm font-semibold tracking-widest text-mars-400 uppercase">How joining works</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">On set by your next shoot.</h2>
          </Reveal>
          <div className="relative mt-12 grid gap-6 md:grid-cols-3">
            <div aria-hidden className="absolute top-6 right-[16%] left-[16%] hidden h-px bg-gradient-to-r from-mars-500/0 via-mars-500/60 to-mars-500/0 md:block" />
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 120}>
                <div className="relative text-center">
                  <span className="relative mx-auto grid h-12 w-12 place-items-center rounded-full border border-mars-400/40 bg-[#141416] font-display text-sm font-semibold text-mars-200 shadow-[0_0_30px_-6px_rgb(247_148_29/0.8)]">{s.n}</span>
                  <h3 className="mt-5 font-display text-lg font-semibold text-white">{s.title}</h3>
                  <p className="mx-auto mt-2 max-w-xs text-sm text-slate-400">{s.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-24">
          <Reveal>
            <div className="relative overflow-hidden rounded-3xl border border-mars-400/20 bg-gradient-to-br from-mars-600/25 via-[#141416] to-[#141416] p-10 sm:p-14">
              <div aria-hidden className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-mars-500/30 blur-3xl" />
              <div className="relative flex flex-col items-center gap-10 text-center md:flex-row md:text-left">
                <Logo large className="h-36 w-36 drop-shadow-[0_0_40px_rgb(247_148_29/0.45)] md:h-44 md:w-44" />
                <div>
                  <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">Ready to roll?</h2>
                  <p className="mt-4 max-w-md text-slate-300">Sign up with your varsity email to join the {brand.short} media crew. It takes under a minute.</p>
                  <div className="mt-8 flex flex-wrap justify-center gap-3 md:justify-start">
                    <Link href={primary.href} className="btn px-6 py-3 text-base">{primary.label}</Link>
                    {!signedIn ? <Link href="/login" className="btn-secondary px-6 py-3 text-base">Sign in</Link> : null}
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm text-slate-400 md:justify-start">
                    Not on the team? Follow along: <Social />
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        <TornFooter
          links={signedIn ? [{ href: "/", label: "Dashboard" }, { href: "/events", label: "Tests & shoots" }, { href: "/tasks", label: "Tasks" }] : [{ href: "/signup", label: "Join the team" }, { href: "/login", label: "Sign in" }]}
          links2={[{ href: "#work", label: "Our work" }, { href: "/admin-login", label: "Admin sign in" }]}
          timeZone={env.timeZone}
          note={`Times in ${env.timeZone}`}
        />
      </div>
    </div>
  );
}
