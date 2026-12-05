import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { getUserFromHeaders } from "@/server/auth";
import { db } from "@/server/db";
import { signInHeaders } from "@/server/test-utils/auth";
import { resetTables } from "@/server/test-utils/reset-db";

import { DEMO_PASSWORD, seed } from "./seed";

describe("prisma/seed.ts demo sign-ins (#11)", () => {
  beforeAll(async () => {
    await resetTables(db, "all");
    await seed(db);
  });

  afterAll(async () => {
    await resetTables(db, "all");
    await db.$disconnect();
  });

  it("#11 gives every seeded user one email+password account with a hashed password", async () => {
    const users = await db.user.findMany({
      select: {
        id: true,
        accounts: {
          select: { providerId: true, accountId: true, password: true },
        },
      },
    });
    expect(users.length).toBeGreaterThan(0);
    for (const user of users) {
      expect(user.accounts).toHaveLength(1);
      const [account] = user.accounts;
      expect(account.providerId).toBe("credential");
      expect(account.accountId).toBe(user.id);
      expect(account.password).not.toBeNull();
      expect(account.password).not.toContain(DEMO_PASSWORD);
    }
  });

  it.each([
    ["broker@example.com", "BROKER"],
    ["agent1@example.com", "AGENT"],
    ["buyer1@example.com", "HOMEBUYER"],
  ])("#11 %s signs in with the demo password as %s", async (email, role) => {
    const headers = await signInHeaders(email, DEMO_PASSWORD);
    expect((await getUserFromHeaders(headers))?.role).toBe(role);
  });
});
