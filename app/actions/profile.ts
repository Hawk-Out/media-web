"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/auth";
import { savePhoto } from "@/lib/storage";
import { SKILLS } from "@/lib/labels";
import { optStr, safeUrl, str } from "@/lib/validate";

const AVATAR_MAX = 2 * 1024 * 1024; // the picker sends ~100 KB; this only guards odd uploads

/** "Save photo" in the Picture card: saves just the new (cropped) picture, nothing else on the form. */
export async function saveAvatar(fd: FormData) {
  const viewer = await requireViewer();
  if (viewer.kind !== "user") redirect("/");
  const avatar = fd.get("avatar");
  if (!(avatar instanceof File) || avatar.size === 0) redirect("/profile?error=nophoto");
  let avatarUrl: string;
  try {
    avatarUrl = await savePhoto(avatar, "avatars", AVATAR_MAX);
  } catch (e) {
    redirect(`/profile?error=${encodeURIComponent((e as Error).message)}`);
  }
  await db.user.update({ where: { id: viewer.user.id }, data: { avatarUrl } });
  revalidatePath("/", "layout"); // the avatar in the top bar changes at once
  redirect("/profile?photo=1");
}

/** Each person edits their own profile: picture, name, skills, bio, phone and links. */
export async function saveProfile(fd: FormData) {
  const viewer = await requireViewer();
  if (viewer.kind !== "user") redirect("/");
  const name = str(fd, "name", 80);
  if (!name) redirect("/profile?error=name");
  const skills = fd.getAll("skills").map(String).filter((s) => SKILLS.includes(s)).slice(0, SKILLS.length);
  const phone = optStr(fd, "phone", 30);
  if (phone && !/^[+\d][\d\s()-]{5,}$/.test(phone)) redirect("/profile?error=phone");

  const links: Record<string, string | null> = {};
  for (const key of ["facebookUrl", "instagramUrl", "portfolioUrl"] as const) {
    const raw = optStr(fd, key, 300);
    const url = raw ? safeUrl(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`) : null;
    if (raw && !url) redirect(`/profile?error=link`);
    links[key] = url;
  }

  let avatarUrl: string | undefined;
  const avatar = fd.get("avatar");
  if (avatar instanceof File && avatar.size > 0) {
    try {
      avatarUrl = await savePhoto(avatar, "avatars", AVATAR_MAX);
    } catch (e) {
      redirect(`/profile?error=${encodeURIComponent((e as Error).message)}`);
    }
  }
  const removeAvatar = fd.get("removeAvatar") === "on";

  await db.user.update({
    where: { id: viewer.user.id },
    data: {
      name,
      skills,
      bio: optStr(fd, "bio", 400),
      phone,
      ...links,
      ...(avatarUrl ? { avatarUrl } : removeAvatar ? { avatarUrl: null } : {}),
    },
  });
  revalidatePath("/", "layout");
  redirect("/profile?saved=1");
}
