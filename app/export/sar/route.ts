import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getViewer } from "@/lib/auth";
import { env } from "@/lib/env";
import { localDayKey } from "@/lib/dates";
import { buildWorkbook } from "@/lib/xlsx";
import { sarSheet } from "@/lib/export-columns";
import { SAR_STATUSES } from "@/lib/sar";

/**
 * The SAR shoot tracker as an Excel file, for everyone who's approved and SAR guests.
 * ?team= and ?status= narrow it the same way the filters on /sar do; without them it's every shoot.
 * Columns: lib/export-columns.ts.
 */
export async function GET(req: NextRequest) {
  const viewer = await getViewer();
  if (!viewer || (viewer.kind === "user" && viewer.user.status !== "APPROVED")) {
    return new Response("Not signed in", { status: 401 });
  }
  const p = req.nextUrl.searchParams;
  const team = p.get("team")?.slice(0, 60) || undefined;
  const status = SAR_STATUSES.find((s) => s.value === p.get("status"))?.value;
  const where: Prisma.SarShootWhereInput = { ...(team ? { subTeam: team } : {}), ...(status ? { status } : {}) };
  const rows = await db.sarShoot.findMany({ where, orderBy: { date: "asc" } });
  const file = buildWorkbook([sarSheet(rows)], env.tzOffset);
  const tag = [team, status && SAR_STATUSES.find((s) => s.value === status)?.label].filter(Boolean).join("-").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="umrt-sar-shoots-${tag ? tag + "-" : ""}${localDayKey(new Date())}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
