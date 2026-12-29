import Link from "next/link";
import { adminLogin } from "@/app/actions/auth";
import Flash from "@/components/Flash";
import AuthShell from "@/components/AuthShell";
import DemoAccounts from "@/components/DemoAccounts";
import Field, { GooeyButton } from "@/components/auth/Field";
import PasswordField from "@/components/auth/PasswordField";

const ERRORS: Record<string, string> = {
  wrong: "Wrong username or password.",
  notset: "The admin password is not set up yet. Add ADMIN_PASSWORD_HASH (see the README).",
};

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return (
    <AuthShell
      title="Admin sign in"
      subtitle="For the team's admin account only."
      footer={<Link href="/login" className="underline">Team sign in</Link>}
    >
      <Flash error={sp.error ? ERRORS[sp.error] ?? "Something went wrong." : null} />
      <DemoAccounts />
      <form action={adminLogin} className="grid gap-3">
        <Field id="username" name="username" label="Username" icon="key" required autoComplete="username" />
        <PasswordField id="password" name="password" label="Password" autoComplete="current-password" />
        <GooeyButton className="mt-2 w-full">Sign in</GooeyButton>
      </form>
    </AuthShell>
  );
}
