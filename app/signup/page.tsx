import Link from "next/link";
import { resendSignupCode, signUp, verifySignup } from "@/app/actions/auth";
import Flash from "@/components/Flash";
import AuthShell from "@/components/AuthShell";
import { allowedEmailDomains } from "@/lib/env";
import Field, { GooeyButton } from "@/components/auth/Field";
import PasswordField from "@/components/auth/PasswordField";

const ERRORS: Record<string, string> = {
  name: "Please type your full name.",
  email: "Please type a valid email address.",
  domain: "Please use your varsity email address.",
  phone: "Please type a valid phone number.",
  mismatch: "The two passwords don't match.",
  short: "Please use at least 8 characters for the password.",
  long: "That password is too long. Please use a shorter one.",
  wait: "A code was sent less than a minute ago. Please check your inbox and spam folder.",
  mailfail: "We couldn't send the email just now. Please try again in a minute, or tell the admin if it keeps happening.",
  expired: "That code has expired. Please ask for a new one.",
  attempts: "Too many wrong tries. Please ask for a new code.",
  badcode: "That code is not right. Please check it and try again.",
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const error = sp.error ? ERRORS[sp.error] ?? "Something went wrong." : null;
  const onCode = sp.step === "code" && sp.email;
  const domains = allowedEmailDomains();
  const example = domains[0] ? `name@${domains[0]}` : "name@uiu.ac.bd";
  return (
    <AuthShell
      tab={onCode ? undefined : "up"}
      title={onCode ? "Check your inbox" : "Join the team"}
      subtitle={onCode
        ? <>We sent a 6-digit code to <strong className="text-slate-100">{sp.email}</strong>. After that, the admin checks your request and gives you a role.</>
        : "Sign up with your varsity email. The admin approves every new account and gives you your role."}
      footer={<Link href="/login" className="underline">Already have an account? Sign in</Link>}
    >
      <Flash error={error} ok={sp.sent ? "A new code is on its way." : null} />
      {sp.demoCode ? <p className="mb-4 rounded-xl bg-sky-500/10 px-3 py-2 text-sm text-sky-100 ring-1 ring-sky-400/30">Demo mode, no email sent. Your code is <strong className="font-display tracking-widest">{sp.demoCode}</strong></p> : null}
      {onCode ? (
        <div className="grid gap-3">
          <form action={verifySignup} className="grid gap-3">
            <input type="hidden" name="email" value={sp.email} />
            <label className="grid gap-1.5" htmlFor="code">
              <span className="text-[12.5px] font-semibold text-slate-200">Code</span>
              <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus
                placeholder="••••••" className="auth-input py-3 text-center font-display text-2xl tracking-[0.6em]" />
            </label>
            <GooeyButton className="mt-2 w-full">Verify email</GooeyButton>
          </form>
          <form action={resendSignupCode} className="text-center">
            <input type="hidden" name="email" value={sp.email} />
            <button className="text-[12.5px] text-slate-400 underline transition hover:text-white">Send a new code</button>
          </form>
        </div>
      ) : (
        <form action={signUp} className="grid gap-3">
          <Field id="name" name="name" label="Full name" icon="user" required maxLength={80} autoFocus autoComplete="name" defaultValue={sp.name ?? ""} placeholder="e.g. Nadia Islam" />
          <Field id="email" name="email" type="email" label="Varsity email" icon="mail" required autoComplete="email" defaultValue={sp.email ?? ""} placeholder={example} />
          <Field id="phone" name="phone" type="tel" label="Phone" icon="phone" required maxLength={30} autoComplete="tel" defaultValue={sp.phone ?? ""} placeholder="+880 1XXX XXXXXX" />
          <PasswordField id="password" name="password" label="Password" autoComplete="new-password" minLength={8} placeholder="At least 8 characters" />
          <PasswordField id="confirmation" name="confirmation" label="Confirm password" autoComplete="new-password" minLength={8} />
          <GooeyButton className="mt-2 w-full">Sign up</GooeyButton>
          <p className="text-center text-[12px] text-slate-500">We email you a code to check it&apos;s your address.</p>
        </form>
      )}
    </AuthShell>
  );
}
