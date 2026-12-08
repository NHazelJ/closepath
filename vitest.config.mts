import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = {
  "@": fileURLToPath(new URL("./src", import.meta.url)),
  // `server-only` throws outside a React Server Components bundle. Tests run in plain
  // Node, so it resolves to an empty module here; Next.js still enforces it in the app.
  "server-only": fileURLToPath(
    new URL("./src/test/server-only-stub.ts", import.meta.url),
  ),
};

export default defineConfig({
  resolve: { alias },
  test: {
    environment: "node",
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          environment: "node",
          include: [
            "src/**/*.test.ts",
            "src/**/*.test.tsx",
            "prisma/**/*.test.ts",
          ],
          exclude: ["**/*.int.test.ts", "**/node_modules/**"],
        },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          environment: "node",
          include: ["src/**/*.int.test.ts", "prisma/**/*.int.test.ts"],
          // Real database (closepath_test via .env.test, or DATABASE_URL in CI).
          setupFiles: ["src/test/load-test-env.ts"],
          // Files share one database, so they run one at a time.
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: [
        "src/components/ui/**",
        "src/generated/**",
        "src/test/**",
        "src/**/*.test.ts",
        "src/**/*.d.ts",
        "src/**/types.ts",
      ],
      thresholds: {
        lines: 70,
        branches: 70,
        functions: 70,
        statements: 70,
      },
    },
  },
});
