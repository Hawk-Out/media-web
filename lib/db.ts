import { PrismaClient } from "@prisma/client";
import { demoMode } from "./demo";
import { demoDb } from "./demo-db";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function realDb() {
  const client = globalForPrisma.prisma ?? new PrismaClient();
  if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = client;
  return client;
}

// Demo mode (lib/demo.ts) swaps in sample data kept in memory, so the real database is never touched.
export const db: PrismaClient = demoMode() ? demoDb() : realDb();
