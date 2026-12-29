import { db } from "@/lib/db";
import { getViewer } from "@/lib/auth";
import { env } from "@/lib/env";
import { localDayKey } from "@/lib/dates";
import { buildWorkbook } from "@/lib/xlsx";
import { componentsSheet } from "@/lib/export-columns";

/**
 * The components inventory (We have) as an Excel file, for everyone approved
 * who can open /components (not SAR guests). Columns: lib/export-columns.ts.
 */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer || (viewer.kind === "user" && viewer.user.status !== "APPROVED")) {
    return new Response("Not signed in", { status: 401 });
  }
  if (viewer.kind === "guest") return new Response("SAR guests can't download the components list.", { status: 403 });

  const items = await db.component.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });
  const file = buildWorkbook([componentsSheet(items)], env.tzOffset);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="umrt-components-${localDayKey(new Date())}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
