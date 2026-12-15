import { execSync } from "node:child_process";

/**
 * #20 E2E setup: apply any pending migrations, then empty closepath_test and load the
 * demo seed (e2e/reset-db.ts), so every run starts from the same data. Refuses any
 * database whose name lacks "test", the same guard as the integration tests
 * (src/test/load-test-env.ts). It never runs `prisma migrate reset`.
 */
export default function globalSetup(): void {
  const url = process.env.DATABASE_URL;
  if (url === undefined || url === "") {
    throw new Error(
      "DATABASE_URL is not set. Create .env.test from .env.example (closepath_test).",
    );
  }
  const databaseName = new URL(url).pathname.replace(/^\//, "");
  if (!databaseName.includes("test")) {
    throw new Error(
      `E2E tests only run against a test database, not "${databaseName}".`,
    );
  }
  execSync("npm run db:test:e2e-data", { stdio: "inherit" });
}
