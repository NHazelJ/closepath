import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { resetTables } from "@/server/test-utils/reset-db";

import { DEMO_PASSWORD, seed, SEED_COUNTS } from "../seed";
import { loadSeedListings } from "../seed/listings";

describe("prisma/seed.ts (ADR-8)", () => {
  beforeAll(async () => {
    await resetTables(db, "all");
    await seed(db);
  });

  afterAll(async () => {
    await resetTables(db, "all");
    await db.$disconnect();
  });

  it("loads every listing from listings.json", async () => {
    expect(await db.listing.count()).toBe(loadSeedListings().length);
  });

  it("creates one broker, the agents with profiles, and the homebuyers", async () => {
    expect(await db.user.count({ where: { role: "BROKER" } })).toBe(1);
    expect(await db.user.count({ where: { role: "AGENT" } })).toBe(
      SEED_COUNTS.agents,
    );
    expect(await db.agentProfile.count()).toBe(SEED_COUNTS.agents);
    expect(await db.user.count({ where: { role: "HOMEBUYER" } })).toBe(
      SEED_COUNTS.homebuyers,
    );
  });

  it("includes one inactive agent, for F4-AC5 demos", async () => {
    expect(await db.agentProfile.count({ where: { active: false } })).toBe(1);
  });

  it("assigns every listing and lead to an active agent", async () => {
    expect(
      await db.listing.count({ where: { agent: { active: false } } }),
    ).toBe(0);
    expect(await db.lead.count({ where: { agent: { active: false } } })).toBe(
      0,
    );
  });

  it("creates leads that each start with an inquiry in their timeline", async () => {
    expect(await db.lead.count()).toBe(SEED_COUNTS.leads);
    expect(
      await db.lead.count({
        where: { activities: { none: { type: "INQUIRY" } } },
      }),
    ).toBe(0);
  });

  it("links some leads to homebuyer accounts by email (Lead.buyerId)", async () => {
    const linked = await db.lead.findMany({
      where: { buyerId: { not: null } },
      select: { email: true, buyer: { select: { email: true } } },
    });
    expect(linked.length).toBeGreaterThan(0);
    for (const lead of linked) {
      expect(lead.buyer?.email).toBe(lead.email);
    }
  });

  it('includes the two follow-up plans, with "New buyer" on days 0, 2 and 7 (F3-AC2)', async () => {
    expect(await db.followUpPlan.count()).toBe(2);
    const newBuyer = await db.followUpPlan.findUniqueOrThrow({
      where: { name: "New buyer" },
      select: { steps: { select: { dayOffset: true } } },
    });
    expect(
      newBuyer.steps.map((s) => s.dayOffset).sort((a, b) => a - b),
    ).toEqual([0, 2, 7]);
  });

  it("uses only fictional email addresses", async () => {
    const users = await db.user.findMany({ select: { email: true } });
    const leads = await db.lead.findMany({ select: { email: true } });
    for (const { email } of [...users, ...leads]) {
      expect(email).toMatch(/@example\.(com|test)$/);
    }
  });

  it("creates the same people every run (fixed faker seed)", async () => {
    const first = await db.user.findMany({
      select: { email: true },
      orderBy: { email: "asc" },
    });
    await resetTables(db, "all");
    await seed(db);
    const second = await db.user.findMany({
      select: { email: true },
      orderBy: { email: "asc" },
    });
    expect(second).toEqual(first);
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
    const { user } = await auth.api.signInEmail({
      body: { email, password: DEMO_PASSWORD },
    });
    expect(user.role).toBe(role);
  });
});
