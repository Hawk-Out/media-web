"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { GearStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { actorOf, requireAdmin, requireManager, requirePerm, type Viewer } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { COMPONENT_CATEGORIES } from "@/lib/labels";
import { oneOf, optStr, safeUrl, str } from "@/lib/validate";

/*
 * Gear requests:
 *   anyone approved asks ─▶ Waiting for review ─(team lead / admin)─▶ Approved ─▶ Purchased
 *                                              └────────────────────▶ Rejected
 * Approval and purchase are separate steps. A request never adds itself to the inventory:
 * after it's purchased, a team lead or the admin adds it with "Add to inventory".
 * Every status change is written to GearRequestEvent (the purchase history).
 */

const refresh = () => {
  revalidatePath("/components");
  revalidatePath("/");
};
const back: (q?: string) => never = (q = "") => {
  revalidatePath("/components");
  revalidatePath("/");
  redirect(`/components${q ? `?${q}` : ""}#requests`);
};

async function move(id: string, from: GearStatus[], to: GearStatus, viewer: Viewer, note: string | null, extra: Record<string, unknown> = {}) {
  const req = await db.gearRequest.findUnique({ where: { id } });
  if (!req || !from.includes(req.status)) back("gearError=state");
  const { count } = await db.gearRequest.updateMany({ where: { id, status: req.status }, data: { status: to, ...extra } });
  if (!count) back("gearError=state");
  await db.gearRequestEvent.create({ data: { requestId: id, fromStatus: req.status, toStatus: to, note, ...actorOf(viewer) } });
  const verb = to === "PURCHASED" ? "Bought" : to === "REJECTED" ? "Not approved" : from.includes("PURCHASED") ? "Marked not bought" : "Approved";
  const asker = req.requestedById ?? (req.requestedByName === "Admin" ? "admin" : null);
  await notify([asker], { kind: "gear", title: `${verb}: ${req.itemName}`, body: note, href: "/components#requests" }, viewer);
  return req;
}

export async function requestGear(fd: FormData) {
  const viewer = await requirePerm("requestGear");
  const itemName = str(fd, "itemName", 150);
  const reason = str(fd, "reason", 2000);
  const quantity = Math.max(1, Math.min(1000, Math.floor(Number(str(fd, "quantity")) || 1)));
  const rawLink = optStr(fd, "link", 500);
  const link = safeUrl(rawLink);
  const priceStr = str(fd, "estPrice", 20);
  const price = priceStr === "" ? null : Number(priceStr);
  if (!itemName) back("gearError=name");
  if (!reason) back("gearError=reason");
  if (rawLink && !link) back("gearError=link");
  if (price !== null && (!Number.isFinite(price) || price < 0)) back("gearError=price");
  const { byName, byRole } = actorOf(viewer);
  const req = await db.gearRequest.create({
    data: {
      itemName, quantity, reason, link, estPrice: price === null ? null : price.toFixed(2), status: "PENDING",
      requestedById: viewer.kind === "user" ? viewer.user.id : null, requestedByName: byName,
    },
  });
  await db.gearRequestEvent.create({ data: { requestId: req.id, fromStatus: null, toStatus: "PENDING", note: null, byName, byRole } });
  await notify("managers", { kind: "gear", title: `${byName} asked for ${itemName}${quantity > 1 ? ` × ${quantity}` : ""}`, body: reason, href: "/components#requests" }, viewer);
  back("gearOk=requested");
}

/** Team lead or admin: approve or reject a waiting request. */
export async function reviewGear(fd: FormData) {
  const viewer = await requireManager();
  const id = str(fd, "id", 50);
  const decision = str(fd, "decision", 20);
  const note = optStr(fd, "note", 1000);
  if (decision === "approve") await move(id, ["PENDING", "REJECTED"], "APPROVED", viewer, note, { reviewNote: note });
  else if (decision === "reject") await move(id, ["PENDING", "APPROVED"], "REJECTED", viewer, note, { reviewNote: note });
  else back("gearError=state");
  refresh();
}

/** Team lead or admin: mark an approved request bought, or undo that. */
export async function setPurchased(fd: FormData) {
  const viewer = await requireManager();
  const id = str(fd, "id", 50);
  const on = fd.get("on") === "1";
  const note = optStr(fd, "note", 1000);
  if (on) await move(id, ["APPROVED"], "PURCHASED", viewer, note);
  else {
    const req = await db.gearRequest.findUnique({ where: { id } });
    if (req?.inventoryId) back("gearError=ininventory");
    await move(id, ["PURCHASED"], "APPROVED", viewer, note ?? "Marked not bought");
  }
  refresh();
}

/** Team lead or admin: after buying, add the item to the inventory (a separate, deliberate step). */
export async function addRequestToInventory(fd: FormData) {
  const viewer = await requireManager();
  const id = str(fd, "id", 50);
  const category = oneOf(str(fd, "category"), COMPONENT_CATEGORIES) ?? "Other";
  const req = await db.gearRequest.findUnique({ where: { id } });
  if (!req || req.status !== "PURCHASED" || req.inventoryId) back("gearError=state");
  const component = await db.component.create({
    data: { name: req.itemName, category, location: optStr(fd, "location", 200), note: req.quantity > 1 ? `Quantity ${req.quantity}` : null },
  });
  await db.gearRequest.update({ where: { id }, data: { inventoryId: component.id } });
  await db.gearRequestEvent.create({ data: { requestId: id, fromStatus: "PURCHASED", toStatus: "PURCHASED", note: "Added to inventory", ...actorOf(viewer) } });
  refresh();
}

export async function deleteGearRequest(fd: FormData) {
  await requireAdmin();
  await db.gearRequest.deleteMany({ where: { id: str(fd, "id", 50) } });
  refresh();
}
