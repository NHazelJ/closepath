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
import { getLeadDetail, listLeads } from "@/server/leads";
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

/** 10:00am Thursday Dec 3 in Los Angeles. */
const NOW = new Date("2026-12-03T18:00:00.000Z");
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ago = (ms: number) => new Date(NOW.getTime() - ms);

function actAs(user: TestUser | null): void {
  vi.mocked(headers).mockResolvedValue(user?.headers ?? new Headers());
}

describe("F2 lead list and lead page DAL (integration)", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let agentA: TestUser;
  let agentB: TestUser;
  let broker: TestUser;
  let buyer: TestUser;
  /** Agent A's leads, and agent B's. */
  let rosa: string;
  let theo: string;
  let mina: string;
  let blair: string;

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

    // Inquiry 2 days ago (20) + 1 inquiry (10) + phone (10) = 40, Warm.
    rosa = await createTestLead({
      agentProfileId: agentA.agentProfileId,
      name: "Rosa Diaz",
      email: "rosa@example.test",
      phone: "555-0101",
      activities: [
        {
          type: "INQUIRY",
          createdAt: ago(2 * DAY),
          body: "Is it near a park?",
        },
      ],
    });
    // Inquiry 10 days ago (10) + 1 inquiry (10) = 20, Cold. Called an hour ago (today).
    theo = await createTestLead({
      agentProfileId: agentA.agentProfileId,
      name: "Theo Park",
      email: "tpark@example.test",
      status: "CONTACTED",
      lastContactedAt: ago(HOUR),
      activities: [
        { type: "INQUIRY", createdAt: ago(10 * DAY) },
        {
          type: "CALL",
          createdAt: ago(HOUR),
          body: "Left a voicemail.",
          authorId: agentA.id,
        },
      ],
    });
    // No activity; phone (10) = 10, Cold.
    mina = await createTestLead({
      agentProfileId: agentA.agentProfileId,
      name: "Mina Rossi",
      email: "mina@example.test",
      phone: "555-0102",
    });
    // Inquiry an hour ago (30) + 1 inquiry (10) + phone (10) = 50, Warm.
    blair = await createTestLead({
      agentProfileId: agentB.agentProfileId,
      name: "Blair Quinn",
      email: "blair@example.test",
      phone: "555-0103",
      activities: [{ type: "INQUIRY", createdAt: ago(HOUR) }],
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

  describe("listLeads", () => {
    it("F2-AC1 an agent lists only the leads assigned to them", async () => {
      actAs(agentA);
      const { leads, showAgent } = await listLeads({});

      expect(leads.map((lead) => lead.id).sort()).toEqual(
        [rosa, theo, mina].sort(),
      );
      expect(showAgent).toBe(false);
    });

    it("F2-AC1 the broker lists every lead, with each lead's agent", async () => {
      actAs(broker);
      const { leads, showAgent } = await listLeads({});

      expect(leads).toHaveLength(4);
      expect(showAgent).toBe(true);
      expect(leads.find((lead) => lead.id === blair)?.agentName).toBe(
        "Blake Agent",
      );
    });

    it("F2-AC1 a homebuyer is forbidden and a signed-out visitor must sign in", async () => {
      actAs(buyer);
      await expect(listLeads({})).rejects.toBeInstanceOf(ForbiddenError);

      actAs(null);
      await expect(listLeads({})).rejects.toBeInstanceOf(UnauthenticatedError);
    });

    it("F2-AC2 shows name, status, score, band and last activity", async () => {
      actAs(agentA);
      const { leads } = await listLeads({});
      const byId = new Map(leads.map((lead) => [lead.id, lead]));

      expect(byId.get(rosa)).toEqual({
        id: rosa,
        name: "Rosa Diaz",
        email: "rosa@example.test",
        status: "NEW",
        score: 40,
        band: "WARM",
        lastActivityAt: ago(2 * DAY),
        agentName: "Avery Agent",
      });
      // Last activity is the newest timeline entry of any kind: here, the call.
      expect(byId.get(theo)).toMatchObject({
        score: 20,
        band: "COLD",
        lastActivityAt: ago(HOUR),
      });
      expect(byId.get(mina)).toMatchObject({
        score: 10,
        band: "COLD",
        lastActivityAt: null,
      });
    });

    it("F2-AC2 orders the table by score, highest first", async () => {
      actAs(agentA);
      const { leads } = await listLeads({});

      expect(leads.map((lead) => lead.id)).toEqual([rosa, theo, mina]);
    });

    it("F2-AC2 filters by status and searches by name or email", async () => {
      actAs(agentA);
      const ids = async (search: Parameters<typeof listLeads>[0]) =>
        (await listLeads(search)).leads.map((lead) => lead.id);

      expect(await ids({ status: "CONTACTED" })).toEqual([theo]);
      expect(await ids({ q: "ROSS" })).toEqual([mina]);
      expect(await ids({ q: "rosa@" })).toEqual([rosa]);
      expect(await ids({ status: "NEW", q: "theo" })).toEqual([]);
    });

    it("F2-AC7 builds today's call list from every open lead, whatever the table filter", async () => {
      actAs(agentA);
      const { leads, callList } = await listLeads({ status: "CONTACTED" });

      expect(leads.map((lead) => lead.id)).toEqual([theo]);
      // Theo was called today, so only Rosa (40) and Mina (10) are left, by score.
      expect(callList.map((lead) => lead.id)).toEqual([rosa, mina]);
    });
  });

  describe("getLeadDetail", () => {
    it("F2-AC1 an agent opens a lead assigned to them", async () => {
      actAs(agentA);

      expect((await getLeadDetail(rosa))?.name).toBe("Rosa Diaz");
    });

    it("F2-AC1 another agent's lead is not found, even with its real id, and the denial is logged", async () => {
      actAs(agentB);
      expect(await getLeadDetail(rosa)).toBeNull();

      actAs(agentA);
      expect(await getLeadDetail(blair)).toBeNull();

      expect(warnings()).toContain("auth.access_denied");
      expect(warnings()).toContain(rosa);
    });

    it("F2-AC1 an unknown lead id is not found", async () => {
      actAs(agentA);

      expect(await getLeadDetail("does-not-exist")).toBeNull();
    });

    it("F2-AC1 the broker opens any agent's lead", async () => {
      actAs(broker);

      expect((await getLeadDetail(blair))?.name).toBe("Blair Quinn");
    });

    it("F2-AC1 a homebuyer is forbidden and a signed-out visitor must sign in", async () => {
      actAs(buyer);
      await expect(getLeadDetail(rosa)).rejects.toBeInstanceOf(ForbiddenError);

      actAs(null);
      await expect(getLeadDetail(rosa)).rejects.toBeInstanceOf(
        UnauthenticatedError,
      );
    });

    it("F2-AC2 F2-AC3 shows the lead's fields, score, band and agent", async () => {
      actAs(agentA);

      expect(await getLeadDetail(rosa)).toMatchObject({
        id: rosa,
        name: "Rosa Diaz",
        email: "rosa@example.test",
        phone: "555-0101",
        status: "NEW",
        score: 40,
        band: "WARM",
        agentName: "Avery Agent",
        lastContactedAt: null,
      });
    });

    it("F2-AC3 shows the timeline newest first, with each entry's author", async () => {
      await db.leadActivity.createMany({
        data: [
          {
            leadId: rosa,
            type: "NOTE",
            body: "Prefers mornings.",
            authorId: agentA.id,
            createdAt: ago(DAY),
          },
          {
            leadId: rosa,
            type: "CALL",
            body: "Booked a call back.",
            authorId: broker.id,
            createdAt: ago(3 * HOUR),
          },
        ],
      });
      actAs(agentA);
      const detail = await getLeadDetail(rosa);

      expect(
        detail?.timeline.map(({ type, body, authorName, createdAt }) => ({
          type,
          body,
          authorName,
          createdAt,
        })),
      ).toEqual([
        {
          type: "CALL",
          body: "Booked a call back.",
          authorName: "Bo Broker",
          createdAt: ago(3 * HOUR),
        },
        {
          type: "NOTE",
          body: "Prefers mornings.",
          authorName: "Avery Agent",
          createdAt: ago(DAY),
        },
        {
          type: "INQUIRY",
          body: "Is it near a park?",
          authorName: null,
          createdAt: ago(2 * DAY),
        },
      ]);
    });
  });
});
