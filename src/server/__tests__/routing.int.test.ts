import { headers } from "next/headers";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { ForbiddenError, UnauthenticatedError } from "@/server/auth";
import { db } from "@/server/db";
import {
  assignNewLeadAgent,
  createRoutingRule,
  deleteRoutingRule,
  getRoutingRules,
  moveRoutingRule,
} from "@/server/routing";
import {
  createSignedInUser,
  type TestUser,
} from "@/server/test-utils/fixtures";
import { resetTables } from "@/server/test-utils/reset-db";

// The DAL reads the session from the request headers; each test picks whose they are.
vi.mock("next/headers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/headers")>()),
  headers: vi.fn(),
}));

const NOW = new Date("2026-12-03T18:00:00.000Z");
const MINUTE = 60_000;

function actAs(user: TestUser | null): void {
  vi.mocked(headers).mockResolvedValue(user?.headers ?? new Headers());
}

function profileId(user: TestUser): string {
  if (user.agentProfileId === null) throw new Error("Not an agent.");
  return user.agentProfileId;
}

const PASADENA_HOME = { city: "Pasadena", price: 750_000 };

describe("F4 routing DAL (integration)", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let avery: TestUser;
  let blake: TestUser;
  let casey: TestUser;
  let broker: TestUser;

  const rule = (
    priority: number,
    agent: TestUser,
    match: { cities?: string[]; minPrice?: number; maxPrice?: number },
  ) =>
    db.routingRule.create({
      data: {
        priority,
        cities: match.cities ?? [],
        minPrice: match.minPrice ?? null,
        maxPrice: match.maxPrice ?? null,
        agentId: profileId(agent),
      },
      select: { id: true },
    });

  const lastAssigned = async (agent: TestUser) =>
    (
      await db.agentProfile.findUniqueOrThrow({
        where: { id: profileId(agent) },
        select: { lastAssignedAt: true },
      })
    ).lastAssignedAt;

  const setLastAssigned = (agent: TestUser, at: Date | null) =>
    db.agentProfile.update({
      where: { id: profileId(agent) },
      data: { lastAssignedAt: at },
    });

  /** Assigns a lead for a listing the way createInquiry will, in a transaction. */
  const assign = (
    listing: { city: string; price: number },
    listingAgent = avery,
  ) =>
    db.$transaction((tx) =>
      assignNewLeadAgent(
        tx,
        { ...listing, agentId: profileId(listingAgent) },
        NOW,
      ),
    );

  beforeEach(async () => {
    await resetTables(db, "all");
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    avery = await createSignedInUser({
      name: "Avery Agent",
      email: "avery@example.test",
      role: "AGENT",
    });
    blake = await createSignedInUser({
      name: "Blake Agent",
      email: "blake@example.test",
      role: "AGENT",
    });
    casey = await createSignedInUser({
      name: "Casey Agent",
      email: "casey@example.test",
      role: "AGENT",
    });
    broker = await createSignedInUser({
      name: "Bo Broker",
      email: "bo@example.test",
      role: "BROKER",
    });
    // Avery got a lead most recently, then Blake, then Casey longest ago.
    await setLastAssigned(avery, new Date(NOW.getTime() - MINUTE));
    await setLastAssigned(blake, new Date(NOW.getTime() - 2 * MINUTE));
    await setLastAssigned(casey, new Date(NOW.getTime() - 3 * MINUTE));
  });

  afterEach(() => {
    warn.mockRestore();
  });

  afterAll(async () => {
    await resetTables(db, "all");
    await db.$disconnect();
  });

  describe("F4-AC1 only the broker changes routing", () => {
    it("F4-AC1 an agent is forbidden from the rules and a visitor must sign in", async () => {
      actAs(avery);
      await expect(getRoutingRules()).rejects.toBeInstanceOf(ForbiddenError);
      actAs(null);
      await expect(getRoutingRules()).rejects.toBeInstanceOf(
        UnauthenticatedError,
      );
    });

    it("F4-AC1 an agent can't create, move or delete a rule, and nothing changes", async () => {
      const { id } = await rule(1, avery, { cities: ["Pasadena"] });
      actAs(avery);

      const refused = { ok: false, reason: "FORBIDDEN" };
      expect(
        await createRoutingRule({
          cities: ["Glendale"],
          minPrice: null,
          maxPrice: null,
          agentId: profileId(avery),
        }),
      ).toEqual(refused);
      expect(await moveRoutingRule(id, "down")).toEqual(refused);
      expect(await deleteRoutingRule(id)).toEqual(refused);

      expect(await db.routingRule.count()).toBe(1);
      expect(warn.mock.calls.join("\n")).toContain("auth.access_denied");
    });

    it("F4-AC1 a homebuyer can't see, create, move or delete rules, and nothing changes (security review)", async () => {
      const homebuyer = await createSignedInUser({
        name: "Hana Buyer",
        email: "hana@example.test",
        role: "HOMEBUYER",
      });
      const first = await rule(1, avery, { cities: ["Pasadena"] });
      await rule(2, blake, { cities: ["Glendale"] });
      actAs(homebuyer);

      await expect(getRoutingRules()).rejects.toBeInstanceOf(ForbiddenError);
      const refused = { ok: false, reason: "FORBIDDEN" };
      expect(
        await createRoutingRule({
          cities: ["Burbank"],
          minPrice: null,
          maxPrice: null,
          agentId: profileId(avery),
        }),
      ).toEqual(refused);
      expect(await moveRoutingRule(first.id, "down")).toEqual(refused);
      expect(await deleteRoutingRule(first.id)).toEqual(refused);

      const rules = await db.routingRule.findMany({
        orderBy: { priority: "asc" },
        select: { id: true, priority: true },
      });
      expect(rules).toHaveLength(2);
      expect(rules[0]).toEqual({ id: first.id, priority: 1 });
      expect(warn.mock.calls.join("\n")).toContain("auth.access_denied");
    });
  });

  describe("F4-AC3 managing rules", () => {
    it("F4-AC3 lists rules in priority order with each agent's name and status", async () => {
      await rule(5, blake, { minPrice: 1_000_000 });
      await rule(2, casey, { cities: ["Glendale"] });
      await db.agentProfile.update({
        where: { id: profileId(casey) },
        data: { active: false },
      });

      actAs(broker);
      const { rules, agents } = await getRoutingRules();

      expect(
        rules.map(({ priority, agentName, agentActive }) => ({
          priority,
          agentName,
          agentActive,
        })),
      ).toEqual([
        { priority: 2, agentName: "Casey Agent", agentActive: false },
        { priority: 5, agentName: "Blake Agent", agentActive: true },
      ]);
      expect(rules[1]).toMatchObject({
        cities: [],
        minPrice: 1_000_000,
        maxPrice: null,
        agentId: profileId(blake),
      });
      expect(agents.map((agent) => agent.name)).toEqual([
        "Avery Agent",
        "Blake Agent",
        "Casey Agent",
      ]);
    });

    it("F4-AC3 a new rule goes after the last one", async () => {
      await rule(3, blake, { cities: ["Glendale"] });
      actAs(broker);

      const result = await createRoutingRule({
        cities: ["Pasadena"],
        minPrice: 500_000,
        maxPrice: 900_000,
        agentId: profileId(avery),
      });

      expect(result.ok).toBe(true);
      const { rules } = await getRoutingRules();
      expect(rules.map((row) => row.priority)).toEqual([3, 4]);
      expect(rules[1]).toMatchObject({
        cities: ["Pasadena"],
        minPrice: 500_000,
        maxPrice: 900_000,
        agentName: "Avery Agent",
      });
    });

    it("F4-AC3 refuses a rule for an agent that doesn't exist", async () => {
      actAs(broker);
      expect(
        await createRoutingRule({
          cities: ["Pasadena"],
          minPrice: null,
          maxPrice: null,
          agentId: "no-such-agent",
        }),
      ).toEqual({ ok: false, reason: "AGENT_NOT_FOUND" });
    });

    it("F4-AC3 moving a rule swaps it with its neighbour; the ends can't move further", async () => {
      const first = await rule(1, avery, { cities: ["Pasadena"] });
      const second = await rule(4, blake, { cities: ["Glendale"] });
      actAs(broker);

      expect((await moveRoutingRule(second.id, "up")).ok).toBe(true);
      const { rules } = await getRoutingRules();
      expect(rules.map((row) => [row.id, row.priority])).toEqual([
        [second.id, 1],
        [first.id, 4],
      ]);

      expect(await moveRoutingRule(second.id, "up")).toEqual({
        ok: false,
        reason: "AT_EDGE",
      });
      expect(await moveRoutingRule("no-such-rule", "down")).toEqual({
        ok: false,
        reason: "NOT_FOUND",
      });
    });

    it("F4-AC3 deletes a rule", async () => {
      const { id } = await rule(1, avery, { cities: ["Pasadena"] });
      actAs(broker);

      expect(await deleteRoutingRule(id)).toEqual({ ok: true, ruleId: id });
      expect(await db.routingRule.count()).toBe(0);
      expect(await deleteRoutingRule(id)).toEqual({
        ok: false,
        reason: "NOT_FOUND",
      });
    });
  });

  describe("assignNewLeadAgent", () => {
    it("F4-AC3 a new lead goes to the first matching rule's agent", async () => {
      await rule(1, blake, { cities: ["Glendale"] });
      await rule(2, avery, { cities: ["Pasadena"], maxPrice: 800_000 });
      await rule(3, casey, { cities: ["Pasadena"] });

      expect(await assign(PASADENA_HOME, casey)).toBe(profileId(avery));
      expect(await lastAssigned(avery)).toEqual(NOW);
    });

    it("F4-AC5 a rule naming an inactive agent falls through to the next rule", async () => {
      await rule(1, blake, { cities: ["Pasadena"] });
      await rule(2, avery, { cities: ["Pasadena"] });
      await db.agentProfile.update({
        where: { id: profileId(blake) },
        data: { active: false },
      });

      expect(await assign(PASADENA_HOME)).toBe(profileId(avery));
    });

    it("F4-AC4 with no match, the agent who least recently got a lead gets it", async () => {
      await rule(1, blake, { cities: ["Glendale"] });

      expect(await assign(PASADENA_HOME)).toBe(profileId(casey));
      expect(await lastAssigned(casey)).toEqual(NOW);
    });

    it("F4-AC4 F4-AC5 round-robin skips inactive agents and spreads leads evenly", async () => {
      await db.agentProfile.update({
        where: { id: profileId(casey) },
        data: { active: false },
      });
      const counts = new Map<string, number>();
      for (let lead = 0; lead < 5; lead += 1) {
        const agentId = await db.$transaction((tx) =>
          assignNewLeadAgent(
            tx,
            { ...PASADENA_HOME, agentId: profileId(avery) },
            new Date(NOW.getTime() + lead * MINUTE),
          ),
        );
        counts.set(agentId, (counts.get(agentId) ?? 0) + 1);
      }

      expect(counts.get(profileId(casey))).toBeUndefined();
      expect(counts.get(profileId(blake))).toBe(3);
      expect(counts.get(profileId(avery))).toBe(2);
    });

    it("F4-AC4 two leads at the same moment go to two different agents", async () => {
      await setLastAssigned(avery, null);
      await setLastAssigned(blake, null);
      await db.agentProfile.update({
        where: { id: profileId(casey) },
        data: { active: false },
      });

      const agents = await Promise.all([
        assign(PASADENA_HOME),
        assign(PASADENA_HOME),
      ]);

      expect(agents.sort()).toEqual(
        [profileId(avery), profileId(blake)].sort(),
      );
    });

    it("F4-AC5 with no active agent, the lead stays with the listing's agent", async () => {
      await db.agentProfile.updateMany({ data: { active: false } });

      expect(await assign(PASADENA_HOME, blake)).toBe(profileId(blake));
    });
  });
});
