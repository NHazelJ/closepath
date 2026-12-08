import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db";
import { resetTables } from "@/server/test-utils/reset-db";

async function insertAgentWithLead() {
  const user = await db.user.create({
    data: { name: "Test Agent", email: "agent@example.test", role: "AGENT" },
  });
  const agent = await db.agentProfile.create({
    data: { userId: user.id, phone: "555-0100" },
  });
  await db.lead.create({
    data: {
      name: "Test Lead",
      email: "lead@example.test",
      agentId: agent.id,
      activities: { create: { type: "INQUIRY", body: "Hello" } },
    },
  });
}

describe("resetTables (integration test helper)", () => {
  beforeEach(async () => {
    await resetTables(db, "all");
  });

  afterAll(async () => {
    await resetTables(db, "all");
    await db.$disconnect();
  });

  it("empties only the tables it is given", async () => {
    await insertAgentWithLead();

    await resetTables(db, ["leadActivity", "lead"]);

    expect(await db.lead.count()).toBe(0);
    expect(await db.leadActivity.count()).toBe(0);
    expect(await db.user.count()).toBe(1);
    expect(await db.agentProfile.count()).toBe(1);
  });

  it("deletes children before parents, whatever order it is given", async () => {
    await insertAgentWithLead();

    await resetTables(db, ["user", "agentProfile", "lead", "leadActivity"]);

    expect(await db.user.count()).toBe(0);
    expect(await db.lead.count()).toBe(0);
  });

  it('empties every table with "all"', async () => {
    await insertAgentWithLead();

    await resetTables(db, "all");

    expect(await db.user.count()).toBe(0);
    expect(await db.agentProfile.count()).toBe(0);
    expect(await db.lead.count()).toBe(0);
  });
});
