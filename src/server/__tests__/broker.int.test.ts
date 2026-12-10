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
import {
  getBrokerDashboard,
  getReassignTargets,
  reassignLead,
} from "@/server/broker";
import { db } from "@/server/db";
import { getLeadDetail } from "@/server/leads";
import {
  createSignedInUser,
  createTestLead,
  type TestUser,
} from "@/server/test-utils/fixtures";
import { resetTables } from "@/server/test-utils/reset-db";

// The DAL reads the session from the request headers; each test picks whose they are.
vi.mock("next/headers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/headers")>()),
  headers: vi.fn(),
}));

/** 10:00am Thursday Dec 3 in Los Angeles. Its week runs Mon Nov 30 to Sun Dec 6. */
const NOW = new Date("2026-12-03T18:00:00.000Z");
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ago = (ms: number) => new Date(NOW.getTime() - ms);

function actAs(user: TestUser | null): void {
  vi.mocked(headers).mockResolvedValue(user?.headers ?? new Headers());
}

function profileId(user: TestUser): string {
  if (user.agentProfileId === null) throw new Error("Not an agent.");
  return user.agentProfileId;
}

describe("F4 broker DAL (integration)", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let agentA: TestUser;
  let agentB: TestUser;
  let broker: TestUser;
  let buyer: TestUser;
  /** Agent A's lead, NEW, created this week, never called. */
  let rosa: string;

  const warnings = () =>
    warn.mock.calls.map((call: unknown[]) => call.join(" ")).join("\n");

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    await resetTables(db, "all");
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    agentA = await createSignedInUser({
      name: "Avery Agent",
      email: "avery@example.test",
      role: "AGENT",
    });
    agentB = await createSignedInUser({
      name: "Blake Agent",
      email: "blake@example.test",
      role: "AGENT",
    });
    broker = await createSignedInUser({
      name: "Bo Broker",
      email: "bo@example.test",
      role: "BROKER",
    });
    buyer = await createSignedInUser({
      name: "Hana Buyer",
      email: "hana@example.test",
      role: "HOMEBUYER",
    });

    rosa = await createTestLead({
      agentProfileId: agentA.agentProfileId,
      name: "Rosa Diaz",
      email: "rosa@example.test",
    });
    await db.lead.update({
      where: { id: rosa },
      data: { createdAt: ago(DAY) },
    });
  });

  afterEach(() => {
    warn.mockRestore();
    vi.useRealTimers();
  });

  afterAll(async () => {
    await resetTables(db, "all");
    await db.$disconnect();
  });

  describe("F4-AC1 broker only", () => {
    it("F4-AC1 an agent or homebuyer is forbidden from the dashboard, and the denial is logged", async () => {
      actAs(agentA);
      await expect(getBrokerDashboard()).rejects.toBeInstanceOf(ForbiddenError);
      actAs(buyer);
      await expect(getBrokerDashboard()).rejects.toBeInstanceOf(ForbiddenError);

      expect(warnings()).toContain("auth.access_denied");
    });

    it("F4-AC1 a signed-out visitor must sign in to see the dashboard", async () => {
      actAs(null);
      await expect(getBrokerDashboard()).rejects.toBeInstanceOf(
        UnauthenticatedError,
      );
    });

    it("F4-AC1 an agent cannot reassign a lead, not even their own", async () => {
      actAs(agentA);
      const result = await reassignLead(rosa, profileId(agentB));

      expect(result).toEqual({ ok: false, reason: "FORBIDDEN" });
      const lead = await db.lead.findUniqueOrThrow({ where: { id: rosa } });
      expect(lead.agentId).toBe(profileId(agentA));
    });

    it("F4-AC1 a homebuyer is forbidden and a visitor must sign in to reassign", async () => {
      actAs(buyer);
      expect(await reassignLead(rosa, profileId(agentB))).toEqual({
        ok: false,
        reason: "FORBIDDEN",
      });
      actAs(null);
      expect(await reassignLead(rosa, profileId(agentB))).toEqual({
        ok: false,
        reason: "UNAUTHENTICATED",
      });
    });

    it("F4-AC1 only the broker gets the agents to reassign to", async () => {
      actAs(agentA);
      expect(await getReassignTargets()).toBeNull();
      actAs(null);
      expect(await getReassignTargets()).toBeNull();
    });
  });

  describe("F4-AC2 getBrokerDashboard", () => {
    it("F4-AC2 shows new leads this week, leads by status and median time to first contact", async () => {
      // Created last week, called 2 hours after it came in.
      await createTestLead({
        agentProfileId: agentA.agentProfileId,
        name: "Theo Park",
        email: "tpark@example.test",
        status: "CONTACTED",
        activities: [
          {
            type: "CALL",
            createdAt: ago(10 * DAY - 2 * HOUR),
            authorId: agentA.id,
          },
          {
            type: "CALL",
            createdAt: ago(DAY),
            authorId: agentA.id,
          },
        ],
      }).then((id) =>
        db.lead.update({
          where: { id },
          data: { createdAt: ago(10 * DAY) },
        }),
      );
      // Agent B's closed deal, created this week, called 4 hours after it came in.
      await createTestLead({
        agentProfileId: agentB.agentProfileId,
        name: "Blair Quinn",
        email: "blair@example.test",
        status: "CLOSED",
        activities: [
          {
            type: "CALL",
            createdAt: ago(2 * DAY - 4 * HOUR),
            authorId: agentB.id,
          },
        ],
      }).then((id) =>
        db.lead.update({
          where: { id },
          data: { createdAt: ago(2 * DAY) },
        }),
      );

      actAs(broker);
      const dashboard = await getBrokerDashboard();

      expect(dashboard.newLeadsThisWeek).toBe(2);
      expect(dashboard.leadsByStatus).toMatchObject({
        NEW: 1,
        CONTACTED: 1,
        CLOSED: 1,
      });
      // First calls only: 2 hours and 4 hours, so the median is 3 hours.
      expect(dashboard.medianFirstContactMs).toBe(3 * HOUR);
    });

    it("F4-AC2 has a row per agent with active leads, % contacted, showings this week and closed deals", async () => {
      await createTestLead({
        agentProfileId: agentB.agentProfileId,
        name: "Blair Quinn",
        email: "blair@example.test",
        status: "CLOSED",
        activities: [
          { type: "CALL", createdAt: ago(DAY), authorId: agentB.id },
        ],
      });
      const listing = await db.listing.create({
        data: {
          address: "1 Example St",
          city: "Pasadena",
          zip: "91101",
          price: 500_000,
          beds: 3,
          baths: 2,
          sqft: 1_500,
          yearBuilt: 2000,
          propertyType: "HOUSE",
          description: "A fictional test home.",
          photos: ["https://picsum.photos/seed/test-1/1200/800"],
          listedAt: new Date("2026-11-01T17:00:00Z"),
          agentId: profileId(agentB),
        },
        select: { id: true },
      });
      const showing = (startsAt: Date, status: "CONFIRMED" | "CANCELLED") =>
        db.showing.create({
          data: {
            listingId: listing.id,
            buyerId: buyer.id,
            agentId: profileId(agentB),
            startsAt,
            endsAt: new Date(startsAt.getTime() + HOUR / 2),
            status,
          },
        });
      await showing(new Date(NOW.getTime() + DAY), "CONFIRMED");
      await showing(new Date(NOW.getTime() + DAY + HOUR), "CANCELLED");
      await showing(new Date(NOW.getTime() + 7 * DAY), "CONFIRMED");

      actAs(broker);
      const { agents } = await getBrokerDashboard();

      expect(agents).toEqual([
        {
          agentId: profileId(agentA),
          name: "Avery Agent",
          active: true,
          activeLeads: 1,
          contactedPercent: 0,
          showingsThisWeek: 0,
          closedDeals: 0,
        },
        {
          agentId: profileId(agentB),
          name: "Blake Agent",
          active: true,
          activeLeads: 0,
          contactedPercent: 100,
          showingsThisWeek: 1,
          closedDeals: 1,
        },
      ]);
    });
  });

  describe("F4-AC6 reassignLead", () => {
    it("F4-AC6 moves the lead to the new agent and records it in the timeline", async () => {
      actAs(broker);
      const result = await reassignLead(rosa, profileId(agentB));

      expect(result.ok).toBe(true);
      const lead = await db.lead.findUniqueOrThrow({
        where: { id: rosa },
        select: {
          agentId: true,
          activities: { select: { type: true, body: true, authorId: true } },
        },
      });
      expect(lead.agentId).toBe(profileId(agentB));
      expect(lead.activities).toEqual([
        {
          type: "REASSIGNMENT",
          body: "Avery Agent → Blake Agent",
          authorId: broker.id,
        },
      ]);
    });

    it("F4-AC6 notifies the new agent by email, through the outbox", async () => {
      actAs(broker);
      await reassignLead(rosa, profileId(agentB));

      const emails = await db.emailMessage.findMany({
        select: { to: true, subject: true, body: true, leadId: true },
      });
      expect(emails).toHaveLength(1);
      expect(emails[0]).toMatchObject({
        to: "blake@example.test",
        subject: "New lead assigned to you: Rosa Diaz",
        leadId: rosa,
      });
      expect(emails[0]?.body).toContain(`/agent/leads/${rosa}`);
    });

    it("F4-AC6 the new agent can open the lead and the old agent no longer can (F2-AC1)", async () => {
      actAs(broker);
      await reassignLead(rosa, profileId(agentB));

      actAs(agentB);
      expect((await getLeadDetail(rosa))?.timeline[0]?.type).toBe(
        "REASSIGNMENT",
      );
      actAs(agentA);
      expect(await getLeadDetail(rosa)).toBeNull();
    });

    it("F4-AC6 refuses an inactive agent, the same agent, an unknown agent and an unknown lead", async () => {
      await db.agentProfile.update({
        where: { id: profileId(agentB) },
        data: { active: false },
      });
      actAs(broker);

      expect(await reassignLead(rosa, profileId(agentB))).toEqual({
        ok: false,
        reason: "AGENT_INACTIVE",
      });
      expect(await reassignLead(rosa, profileId(agentA))).toEqual({
        ok: false,
        reason: "SAME_AGENT",
      });
      expect(await reassignLead(rosa, "no-such-agent")).toEqual({
        ok: false,
        reason: "AGENT_NOT_FOUND",
      });
      expect(await reassignLead("no-such-lead", profileId(agentA))).toEqual({
        ok: false,
        reason: "NOT_FOUND",
      });

      expect(await db.leadActivity.count()).toBe(0);
      expect(await db.emailMessage.count()).toBe(0);
    });

    it("F4-AC5 F4-AC6 refuses an agent deactivated after the check but before the write (security review)", async () => {
      // Deactivate the target the moment the transaction starts: after reassignLead read
      // it as active, before it writes.
      const transaction = db.$transaction.bind(db);
      const spy = vi
        .spyOn(db, "$transaction")
        .mockImplementationOnce(async (...args: unknown[]) => {
          await db.agentProfile.update({
            where: { id: profileId(agentB) },
            data: { active: false },
          });
          return (transaction as (...a: unknown[]) => Promise<unknown>)(
            ...args,
          );
        });
      actAs(broker);

      try {
        expect(await reassignLead(rosa, profileId(agentB))).toEqual({
          ok: false,
          reason: "AGENT_INACTIVE",
        });
      } finally {
        spy.mockRestore();
      }
      const lead = await db.lead.findUniqueOrThrow({ where: { id: rosa } });
      expect(lead.agentId).toBe(profileId(agentA));
      expect(await db.leadActivity.count()).toBe(0);
      expect(await db.emailMessage.count()).toBe(0);
    });

    it("F4-AC6 the broker gets the active agents to reassign to, by name", async () => {
      const casey = await createSignedInUser({
        name: "Casey Agent",
        email: "casey@example.test",
        role: "AGENT",
      });
      await db.agentProfile.update({
        where: { id: profileId(casey) },
        data: { active: false },
      });

      actAs(broker);
      expect(await getReassignTargets()).toEqual([
        { id: profileId(agentA), name: "Avery Agent" },
        { id: profileId(agentB), name: "Blake Agent" },
      ]);
    });
  });
});
