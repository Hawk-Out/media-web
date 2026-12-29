import Link from "next/link";
import { loginWithPassword, requestReset, resetPassword } from "@/app/actions/auth";
import Flash from "@/components/Flash";
import AuthShell from "@/components/AuthShell";
import DemoAccounts from "@/components/DemoAccounts";
import Field, { GooeyButton } from "@/components/auth/Field";
import PasswordField from "@/components/auth/PasswordField";

const ERRORS: Record<string, string> = {
  email: "Please type a valid email address.",
  credentials: "The email, username or password is incorrect.",
  disabled: "This account has been turned off. Please talk to the admin.",
  rejected: "This sign-up request was not approved. Please talk to the admin.",
  exists: "That email already has an account. Please sign in.",
  wait: "A code was sent less than a minute ago. Please check your inbox and spam folder.",
  mailfail: "We couldn't send the email just now. Please try again in a minute, or tell the admin if it keeps happening.",
  expired: "That code has expired. Please ask for a new one.",
  attempts: "Too many wrong tries. Please ask for a new code.",
  badcode: "That code is not right. Please check it and try again.",
  mismatch: "The two passwords don't match.",
  short: "Please use at least 8 characters.",
  long: "That password is too long. Please use a shorter one.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const error = sp.error ? ERRORS[sp.error] ?? "Something went wrong." : null;
  const reset = sp.mode === "reset";
  const onCode = reset && sp.step === "code" && sp.email;
  const codeBox = (
    <label className="grid gap-1.5" htmlFor="code">
      <span className="text-[12.5px] font-semibold text-slate-200">Code</span>
      <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus
        placeholder="••••••" className="auth-input py-3 text-center font-display text-2xl tracking-[0.6em]" />
    </label>
  );
  return (
    <AuthShell
      tab={reset ? undefined : "in"}
      title={reset ? "Reset your password" : "Welcome back"}
      subtitle={onCode
        ? <>If <strong className="text-slate-100">{sp.email}</strong> has an account, we sent it a 6-digit code.</>
        : reset ? "We'll email you a code to set a new password." : null}
      footer={<span className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1"><Link href="/signup" className="underline">New here? Create an account</Link><Link href="/admin-login" className="underline">Admin sign in</Link></span>}
    >
      <Flash error={error} ok={sp.reset ? "Your password is changed. Please sign in." : null} />
      {!reset ? <DemoAccounts /> : null}
      {sp.demoCode ? <p className="mb-4 rounded-xl bg-sky-500/10 px-3 py-2 text-sm text-sky-100 ring-1 ring-sky-400/30">Demo mode, no email sent. Your code is <strong className="font-display tracking-widest">{sp.demoCode}</strong></p> : null}
      {onCode ? (
        <form action={resetPassword} className="grid gap-3">
          <input type="hidden" name="email" value={sp.email} />
          {codeBox}
          <PasswordField id="password" name="password" label="New password" autoComplete="new-password" minLength={8} placeholder="At least 8 characters" />
          <PasswordField id="confirmation" name="confirmation" label="Type it again" autoComplete="new-password" minLength={8} />
          <GooeyButton className="mt-2 w-full">Set new password</GooeyButton>
          <p className="text-center text-[12.5px] text-slate-400"><Link href="/login?mode=reset" className="underline">Get a new code</Link></p>
        </form>
      ) : reset ? (
        <form action={requestReset} className="grid gap-3">
          <Field id="email" name="email" type="email" label="Email" icon="mail" required autoFocus defaultValue={sp.email ?? ""} placeholder="name@uiu.ac.bd" />
          <GooeyButton className="mt-2 w-full">Email me a code</GooeyButton>
          <p className="text-center text-[12.5px] text-slate-400">Sign in with a username (SAR guest)? Ask the media team admin for a new password.</p>
          <p className="text-center text-[12.5px] text-slate-400"><Link href="/login" className="underline">Back to sign in</Link></p>
        </form>
      ) : (
        <form action={loginWithPassword} className="grid gap-3">
          <Field id="email" name="email" type="text" label="Email or username" icon="user" required autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} defaultValue={sp.email ?? ""} placeholder="name@uiu.ac.bd" />
          <PasswordField id="password" name="password" label="Password" autoComplete="current-password" />
          <div className="-mt-1 text-right"><Link href="/login?mode=reset" className="text-[12.5px] text-slate-400 underline">Forgot your password?</Link></div>
          <GooeyButton className="mt-1 w-full">Sign in</GooeyButton>
        </form>
      )}
    </AuthShell>
  );
}
