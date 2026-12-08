import "server-only";

import type { Prisma, PrismaClient } from "@/generated/prisma/client";

/**
 * Every table, children before parents, so deletes never hit a foreign key.
 * Add new models here (the type check below fails until you do).
 */
const TABLES_CHILD_FIRST = [
  "followUpSend",
  "emailMessage",
  "followUpEnrollment",
  "followUpStep",
  "followUpPlan",
  "leadActivity",
  "showing",
  "savedListing",
  "routingRule",
  "lead",
  "listing",
  "agentProfile",
  "session",
  "account",
  "verification",
  "rateLimit",
  "formRateLimit",
  "user",
] as const satisfies readonly (keyof PrismaClient)[];

export type TableName = (typeof TABLES_CHILD_FIRST)[number];

// Compile-time check that the list covers every model in the schema.
type MissingTables = Exclude<Uncapitalize<Prisma.ModelName>, TableName>;
const everyModelListed: [MissingTables] extends [never] ? true : MissingTables =
  true;
void everyModelListed;

type DeleteManyDelegate = { deleteMany: () => Prisma.PrismaPromise<unknown> };

/**
 * Integration-test helper: empties the given tables (or "all") in one transaction,
 * children first whatever order they are passed in. Uses Prisma deleteMany, so no raw SQL.
 * A test file calls it in beforeEach, then inserts only the rows it needs (docs/testing.md).
 */
export async function resetTables(
  db: PrismaClient,
  tables: readonly TableName[] | "all",
): Promise<void> {
  const wanted = new Set<TableName>(
    tables === "all" ? TABLES_CHILD_FIRST : tables,
  );
  const ordered = TABLES_CHILD_FIRST.filter((table) => wanted.has(table));
  await db.$transaction(
    ordered.map((table) =>
      (db[table] as unknown as DeleteManyDelegate).deleteMany(),
    ),
  );
}
