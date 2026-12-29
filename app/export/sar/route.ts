import { db } from "@/lib/db";
import { getViewer } from "@/lib/auth";
import { env } from "@/lib/env";
import { localDayKey } from "@/lib/dates";
import { buildWorkbook } from "@/lib/xlsx";
import { sarSheet } from "@/lib/export-columns";

/** The SAR shoot tracker as an Excel file, for everyone who's approved and SAR guests. Columns: lib/export-columns.ts. */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer || (viewer.kind === "user" && viewer.user.status !== "APPROVED")) {
    return new Response("Not signed in", { status: 401 });
  }
  const rows = await db.sarShoot.findMany({ orderBy: { date: "asc" } });
  const file = buildWorkbook([sarSheet(rows)], env.tzOffset);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="umrt-sar-shoots-${localDayKey(new Date())}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
