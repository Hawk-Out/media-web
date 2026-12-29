"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin, requireManager, requirePerm } from "@/lib/auth";
import { savePhoto } from "@/lib/storage";
import { COMPONENT_CATEGORIES } from "@/lib/labels";
import { oneOf, optStr, str } from "@/lib/validate";

// ---- Components library (photos + names) ----

/** Team leads, the admin and members add and edit inventory. Interns can only look. */
export async function saveComponent(fd: FormData) {
  await requirePerm("editInventory");
  const id = optStr(fd, "id", 50);
  const name = str(fd, "name", 150);
  const category = oneOf(str(fd, "category"), COMPONENT_CATEGORIES) ?? "Other";
  const location = optStr(fd, "location", 200);
  const note = optStr(fd, "note", 2000);
  if (!name) redirect("/components?error=name");

  let imageUrl: string | undefined;
  const photo = fd.get("photo");
  if (photo instanceof File && photo.size > 0) {
    try {
      imageUrl = await savePhoto(photo);
    } catch (e) {
      redirect(`/components?error=${encodeURIComponent((e as Error).message)}`);
    }
  }
  const data = { name, category, location, note, ...(imageUrl ? { imageUrl } : {}) };
  if (id) await db.component.update({ where: { id }, data });
  else await db.component.create({ data });
  revalidatePath("/components");
  redirect("/components?ok=1");
}

/** Members, team leads and the admin delete inventory items (not associate members or interns).
 *  The item's photo is removed from Vercel Blob too, so storage doesn't fill up with orphans. */
export async function deleteComponent(fd: FormData) {
  await requirePerm("editInventory");
  const id = str(fd, "id", 50);
  const item = await db.component.findUnique({ where: { id } });
  if (!item) return revalidatePath("/components");
  await db.component.delete({ where: { id } });
  if (item.imageUrl?.includes(".blob.vercel-storage.com/") && process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const { del } = await import("@vercel/blob");
      await del(item.imageUrl);
    } catch (e) {
      console.error("Could not delete the old photo from Blob:", e); // the item itself is gone either way
    }
  }
  revalidatePath("/components");
}

// ---- The old to-buy list (before gear requests). Kept so older rows stay visible. ----

export async function toggleBought(fd: FormData) {
  await requireManager();
  const id = str(fd, "id", 50);
  const item = await db.neededItem.findUnique({ where: { id } });
  if (!item) return;
  await db.neededItem.update({ where: { id }, data: { bought: !item.bought, boughtAt: item.bought ? null : new Date() } });
  revalidatePath("/components");
}

export async function deleteNeeded(fd: FormData) {
  await requireAdmin();
  await db.neededItem.deleteMany({ where: { id: str(fd, "id", 50) } });
  revalidatePath("/components");
}
