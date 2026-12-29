import Link from "next/link";
import { redirect } from "next/navigation";
import { setPassword } from "@/app/actions/auth";
import Flash from "@/components/Flash";
import { getViewer } from "@/lib/auth";

/** Changing your password now lives in My profile. This page stays only for people still waiting
 *  for approval (they can't open My profile yet); everyone else is sent to My profile. */
const ERRORS: Record<string, string> = {
  current: "Your current password isn't right.",
  mismatch: "The passwords do not match.",
  short: "Use a password with at least 8 characters.",
  long: "Password must be no more than 72 bytes.",
  same: "The new password is the same as the current one.",
};

export default async function PasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "user") redirect("/login");
  if (viewer.user.status === "APPROVED") redirect("/profile#password");
  if (viewer.user.status === "DISABLED" || viewer.user.status === "REJECTED") redirect("/login?error=disabled");

  const params = await searchParams;
  const hasPassword = !!viewer.user.passwordHash;
  const error = params.error ? ERRORS[params.error] ?? "Could not save your password." : null;
  return (
    <section className="mx-auto max-w-md space-y-5 py-10">
      <div>
        <h1 className="h1">{hasPassword ? "Change your password" : "Set a password"}</h1>
        <p className="muted mt-2">{hasPassword ? "Type your current password, then the new one twice." : "Set a password to sign in with your email."}</p>
      </div>
      <Flash error={error} />
      <form action={setPassword} className="card space-y-4">
        {hasPassword ? (
          <div>
            <label className="label" htmlFor="currentPassword">Current password</label>
            <input id="currentPassword" name="currentPassword" type="password" required autoComplete="current-password" className="input py-2.5" />
          </div>
        ) : null}
        <div>
          <label className="label" htmlFor="password">New password</label>
          <input id="password" name="password" type="password" minLength={8} maxLength={72} required autoComplete="new-password" className="input py-2.5" />
        </div>
        <div>
          <label className="label" htmlFor="confirmation">Confirm password</label>
          <input id="confirmation" name="confirmation" type="password" minLength={8} maxLength={72} required autoComplete="new-password" className="input py-2.5" />
        </div>
        <button className="btn w-full py-2.5">{hasPassword ? "Change password" : "Save password"}</button>
      </form>
      <Link href="/pending" className="muted block text-center underline">Back</Link>
    </section>
  );
}
