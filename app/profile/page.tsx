import Link from "next/link";
import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { SKILLS } from "@/lib/labels";
import { fmtDate } from "@/lib/dates";
import { saveAvatar, saveProfile } from "@/app/actions/profile";
import { setPassword } from "@/app/actions/auth";
import Flash from "@/components/Flash";
import Avatar from "@/components/Avatar";
import RoleChip from "@/components/RoleChip";
import AvatarPicker from "@/components/AvatarPicker";
import SubmitButton from "@/components/SubmitButton";

const PW_ERRORS: Record<string, string> = {
  current: "Your current password isn't right.",
  mismatch: "The two new passwords don't match.",
  short: "Please use at least 8 characters.",
  long: "That password is too long. Please use a shorter one.",
  same: "The new password is the same as the current one.",
};

const ERRORS: Record<string, string> = {
  name: "Please add your name.",
  phone: "That phone number doesn't look right. Use digits, spaces and + only.",
  link: "One of the links isn't a web address. Paste the full link, like https://facebook.com/yourname.",
  nophoto: "Please choose a photo first.",
};

export const metadata = { title: "My profile" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await requireViewer();
  if (viewer.kind !== "user") redirect("/members");
  const u = viewer.user;
  const sp = await searchParams;
  const error = sp.error ? ERRORS[sp.error] ?? sp.error : null;

  return (
    <div className="space-y-6">
      {/* Header card */}
      <div className="card relative overflow-hidden bg-gradient-to-br from-mars-600/25 via-white/[0.03] to-white/[0.03]">
        <div aria-hidden className="absolute -top-20 -right-16 h-56 w-56 rounded-full bg-mars-500/25 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <Avatar name={u.name || u.email} src={u.avatarUrl} className="h-20 w-20" textClass="text-2xl" />
          <div className="min-w-0">
            <h1 className="h1">{u.name || "Your profile"}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <RoleChip role={u.tag} />
              <span className="muted">Joined {fmtDate(u.createdAt)}</span>
            </div>
          </div>
          <Link href={`/members?tab=team&member=${u.id}#member`} className="btn-secondary ml-auto">See it as others do</Link>
        </div>
      </div>

      <Flash error={error} ok={sp.saved ? "Profile saved." : sp.photo ? "Photo saved. It now shows everywhere on the site." : null} />

      <form action={saveProfile} className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_1fr]">
        <section className="card space-y-5">
          <h2 className="h2">Picture</h2>
          <AvatarPicker key={u.avatarUrl ?? "none"} current={u.avatarUrl} name={u.name || "you"} saveAction={saveAvatar} />
          {u.avatarUrl ? (
            <label className="flex items-center gap-2 border-t border-white/10 pt-4 text-sm text-slate-300"><input type="checkbox" name="removeAvatar" /> Remove my picture <span className="text-slate-500">(then press Save profile)</span></label>
          ) : null}
        </section>

        <section className="card space-y-4">
          <h2 className="h2">About you</h2>
          <div>
            <label className="label" htmlFor="name">Name</label>
            <input id="name" name="name" required maxLength={80} defaultValue={u.name ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="bio">Short bio</label>
            <textarea id="bio" name="bio" rows={3} maxLength={400} defaultValue={u.bio ?? ""} className="input" placeholder="What you do on the crew, what you're learning" />
          </div>
          <div>
            <label className="label" htmlFor="phone">Phone (optional)</label>
            <input id="phone" name="phone" inputMode="tel" maxLength={30} defaultValue={u.phone ?? ""} className="input" placeholder="+880 1…" />
            <p className="mt-1 text-xs text-slate-500">Only team leads and admins see your phone number.</p>
          </div>
        </section>

        <section className="card space-y-3 lg:col-span-2">
          <h2 className="h2">Media skills</h2>
          <div className="flex flex-wrap gap-2">
            {SKILLS.map((s) => (
              <label key={s} className="cursor-pointer">
                <input type="checkbox" name="skills" value={s} defaultChecked={u.skills.includes(s)} className="peer sr-only" />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-300 transition peer-checked:border-mars-400/50 peer-checked:bg-mars-500/20 peer-checked:text-mars-100 peer-focus-visible:ring-2 peer-focus-visible:ring-white/50 hover:border-white/25">
                  {s}
                </span>
              </label>
            ))}
          </div>
        </section>

        <section className="card grid gap-4 sm:grid-cols-3 lg:col-span-2">
          <h2 className="h2 sm:col-span-3">Links</h2>
          <div>
            <label className="label" htmlFor="facebookUrl">Facebook</label>
            <input id="facebookUrl" name="facebookUrl" maxLength={300} defaultValue={u.facebookUrl ?? ""} className="input" placeholder="facebook.com/yourname" />
          </div>
          <div>
            <label className="label" htmlFor="instagramUrl">Instagram</label>
            <input id="instagramUrl" name="instagramUrl" maxLength={300} defaultValue={u.instagramUrl ?? ""} className="input" placeholder="instagram.com/yourname" />
          </div>
          <div>
            <label className="label" htmlFor="portfolioUrl">Portfolio or YouTube</label>
            <input id="portfolioUrl" name="portfolioUrl" maxLength={300} defaultValue={u.portfolioUrl ?? ""} className="input" placeholder="youtube.com/@you" />
          </div>
        </section>

        {/* Stays in view while you scroll the form (above the dock on phones). */}
        <div className="sticky bottom-[88px] z-20 flex flex-wrap items-center justify-end gap-3 self-end rounded-2xl border border-white/10 bg-(--surface)/95 px-4 py-3 shadow-[0_-10px_30px_-12px_rgb(0_0_0/0.8)] lg:bottom-4 lg:col-span-2">
          <span className="muted mr-auto">Saves your name, bio, phone, skills and links, and your new picture if you chose one.</span>
          <SubmitButton name="intent" value="profile" className="btn px-6 py-2.5" doneLabel="Saved">Save profile</SubmitButton>
        </div>
      </form>

      {/* Change password, right here in My profile */}
      <section id="password" className="card scroll-mt-24 space-y-4">
        <div>
          <h2 className="h2">{u.passwordHash ? "Change password" : "Set a password"}</h2>
          <p className="muted">{u.passwordHash ? "Type your current password, then the new one twice." : "Set a password to sign in with your email."}</p>
        </div>
        <Flash error={sp.pwError ? PW_ERRORS[sp.pwError] ?? "Couldn't change your password." : null} ok={sp.password ? "Password changed. Use the new one next time you sign in." : null} />
        <form action={setPassword} className="grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="back" value="profile" />
          {u.passwordHash ? (
            <div>
              <label className="label" htmlFor="currentPassword">Current password</label>
              <input id="currentPassword" name="currentPassword" type="password" required autoComplete="current-password" className="input" />
            </div>
          ) : null}
          <div>
            <label className="label" htmlFor="newPassword">New password</label>
            <input id="newPassword" name="password" type="password" minLength={8} maxLength={72} required autoComplete="new-password" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="confirmation">Confirm new password</label>
            <input id="confirmation" name="confirmation" type="password" minLength={8} maxLength={72} required autoComplete="new-password" className="input" />
          </div>
          <div className="sm:col-span-3"><button className="btn px-6 py-2.5">{u.passwordHash ? "Change password" : "Save password"}</button></div>
        </form>
        <p className="muted">Forgot your current password? Sign out and use <span className="text-slate-200">Forgot your password?</span> on the sign-in page.</p>
      </section>
    </div>
  );
}
