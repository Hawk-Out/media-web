import { db } from "@/lib/db";
import { getViewer } from "@/lib/auth";
import { fmtDate, localDayKey } from "@/lib/dates";
import { gearStatusLabel } from "@/lib/labels";

function cell(v: string | number | null | undefined) {
  let s = v === null || v === undefined ? "" : String(v);
  // Stop spreadsheet apps from running text that starts like a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

/** Gear requests as CSV, for everyone signed in and approved (everyone can see the requests). */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer || !viewer.perms.requestGear) {
    return new Response("Not signed in", { status: 401 });
  }
  const items = await db.gearRequest.findMany({ orderBy: { createdAt: "desc" } });
  const header = ["Item", "Quantity", "Price each, about (BDT)", "Total (BDT)", "Status", "In inventory", "Why", "Asked by", "Asked on", "Link"];
  const rows = items.map((i) => {
    const price = i.estPrice ? Number(i.estPrice) : null;
    return [
      i.itemName, i.quantity, price?.toFixed(2) ?? "", price !== null ? (price * i.quantity).toFixed(2) : "",
      gearStatusLabel(i.status), i.inventoryId ? "Yes" : "No", i.reason, i.requestedByName, fmtDate(i.createdAt), i.link ?? "",
    ].map(cell).join(",");
  });
  const csv = "\uFEFF" + [header.map(cell).join(","), ...rows].join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="gear-requests-${localDayKey(new Date())}.csv"`,
    },
  });
}
