/**
 * Prisma 7 CLI config (migrate, generate, seed). Prisma 7 no longer reads .env on its own.
 *
 * Env files, first match wins (dotenv never overwrites a variable that is already set):
 * - DATABASE_URL from the shell or CI;
 * - `.env.test` when run from an npm `db:test:*` script (npm sets npm_lifecycle_event
 *   to the script name, which works in every shell, PowerShell included);
 * - `.env.local`, then `.env`, for local development.
 *
 * `prisma db seed` runs the seed as a child process, so it inherits what is loaded here.
 */
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

const isTestScript =
  process.env.npm_lifecycle_event?.startsWith("db:test:") ?? false;
const envFiles = isTestScript ? [".env.test"] : [".env.local", ".env"];
config({ path: envFiles, quiet: true });

// Optional here so `prisma generate` and `prisma format` work without a database;
// `migrate` and `db` commands fail with a clear error when it is missing.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node --import tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
