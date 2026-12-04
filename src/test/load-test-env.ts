/**
 * Vitest setup for integration tests: loads `.env.test` (the closepath_test database).
 * A DATABASE_URL that is already set (CI) wins, because dotenv never overwrites.
 * Refuses to run against anything that is not a test database.
 */
import { config } from "dotenv";

config({ path: ".env.test", quiet: true });

const url = process.env.DATABASE_URL;
if (url === undefined || url === "") {
  throw new Error(
    "DATABASE_URL is not set. Create .env.test from .env.example (closepath_test).",
  );
}
const databaseName = new URL(url).pathname.replace(/^\//, "");
if (!databaseName.includes("test")) {
  throw new Error(
    `Integration tests only run against a test database, not "${databaseName}".`,
  );
}
