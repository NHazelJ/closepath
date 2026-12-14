import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { type Prisma, PrismaClient } from "@/generated/prisma/client";

/**
 * The one Prisma client for the app. Only the DAL (src/server) imports it (ADR-4).
 * It uses the standard pg driver adapter, which works with Docker, CI and Neon (ADR-12).
 */
function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (connectionString === undefined || connectionString === "") {
    throw new Error("DATABASE_URL is not set.");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// Reuse one client across hot reloads in development, so connections don't pile up.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db: PrismaClient = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}

/**
 * Holds a PostgreSQL advisory lock on `key` until the transaction ends, so concurrent
 * transactions on the same key run one at a time instead of racing (#14 security
 * review). The key is a bound parameter of the tagged template, never spliced into SQL.
 */
export async function lockForTransaction(
  tx: Prisma.TransactionClient,
  key: string,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
}
