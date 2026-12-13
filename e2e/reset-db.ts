/**
 * #20 E2E data: empty every table and load the demo seed, the way the integration tests
 * reset (resetTables with Prisma deleteMany, no raw SQL and no `prisma migrate reset`).
 * Run by e2e/global-setup.ts after `prisma migrate deploy`, with DATABASE_URL already
 * checked to be a test database. Needs `--conditions=react-server` for "server-only".
 */
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";
import { resetTables } from "@/server/test-utils/reset-db";

import { seed } from "../prisma/seed";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (connectionString === undefined || connectionString === "") {
    throw new Error("DATABASE_URL is not set.");
  }
  if (!new URL(connectionString).pathname.includes("test")) {
    throw new Error("E2E data only goes into a test database.");
  }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await resetTables(db, "all");
    await seed(db);
    console.log("E2E: emptied closepath_test and loaded the demo seed.");
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
