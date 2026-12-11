import { refresh } from "next/cache";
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

import {
  addNote,
  changeStatus,
  logCall,
  requestInfo,
} from "@/server/actions/leads";
import { db } from "@/server/db";
import {
  createSignedInUser,
  createTestLead,
  createTestListing,
  type TestUser,
} from "@/server/test-utils/fixtures";
import { resetTables } from "@/server/test-utils/reset-db";

// The actions read the session from the request headers; each test picks whose they are.
vi.mock("next/headers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/headers")>()),
  headers: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

/** 10:00am Thursday Dec 3 in Los Angeles. */
const NOW = new Date("2026-12-03T18:00:00.000Z");

function actAs(user: TestUser | null): void {
  vi.mocked(headers).mockResolvedValue(user?.headers ?? new Headers());
}

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

describe("F2 lead actions (integration)", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let agentA: TestUser;
  let agentB: TestUser;
  let broker: TestUser;
  let buyer: TestUser;
  /** Agent A's lead, and agent B's. Both NEW, never contacted, no timeline. */
  let rosa: string;
  let blair: string;

  const warnings = () =>
    warn.mock.calls.map((call: unknown[]) => call.join(" ")).join("\n");

  const activities = (leadId: string) =>
    db.leadActivity.findMany({
      where: { leadId },
      select: { type: true, body: true, authorId: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });

  const lead = (leadId: string) =>
    db.lead.findUniqueOrThrow({
      where: { id: leadId },
      select: { status: true, lastContactedAt: true },
    });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    vi.mocked(refresh).mockClear();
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
    blair = await createTestLead({
      agentProfileId: agentB.agentProfileId,
      name: "Blair Quinn",
      email: "blair@example.test",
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

  describe("an agent working their own lead", () => {
    it("F2-AC4 adds a note with its author and time", async () => {
      actAs(agentA);
      const result = await addNote(
        null,
        form({ leadId: rosa, body: "  Prefers mornings.  " }),
      );

      expect(result).toMatchObject({ ok: true });
      expect(await activities(rosa)).toEqual([
        {
          type: "NOTE",
          body: "Prefers mornings.",
          authorId: agentA.id,
          createdAt: NOW,
        },
      ]);
      expect(refresh).toHaveBeenCalledTimes(1);
    });

    it("F2-AC4 logs a call with a note and marks the lead contacted now", async () => {
      actAs(agentA);
      const result = await logCall(
        null,
        form({ leadId: rosa, body: "Left a voicemail." }),
      );

      expect(result).toMatchObject({ ok: true });
      expect(await activities(rosa)).toEqual([
        {
          type: "CALL",
          body: "Left a voicemail.",
          authorId: agentA.id,
          createdAt: NOW,
        },
      ]);
      expect((await lead(rosa)).lastContactedAt).toEqual(NOW);
      expect(refresh).toHaveBeenCalledTimes(1);
    });

    it("F2-AC4 logs a call without a note", async () => {
      actAs(agentA);
      const result = await logCall(null, form({ leadId: rosa, body: "" }));

      expect(result).toMatchObject({ ok: true });
      expect(await activities(rosa)).toEqual([
        { type: "CALL", body: null, authorId: agentA.id, createdAt: NOW },
      ]);
    });

    it("F2-AC4 changes status and records the old and new status", async () => {
      actAs(agentA);
      const result = await changeStatus(
        null,
        form({ leadId: rosa, status: "CONTACTED" }),
      );

      expect(result).toMatchObject({ ok: true });
      expect(await activities(rosa)).toEqual([
        {
          type: "STATUS_CHANGE",
          body: "NEW → CONTACTED",
          authorId: agentA.id,
          createdAt: NOW,
        },
      ]);
      // Only a logged call counts as contact.
      expect(await lead(rosa)).toEqual({
        status: "CONTACTED",
        lastContactedAt: null,
      });
      expect(refresh).toHaveBeenCalledTimes(1);
    });

    it("F2-AC4 rejects the status the lead already has", async () => {
      actAs(agentA);
      const result = await changeStatus(
        null,
        form({ leadId: rosa, status: "NEW" }),
      );

      expect(result).toEqual({
        ok: false,
        error: "This lead already has that status.",
      });
      expect(await activities(rosa)).toEqual([]);
      expect(refresh).not.toHaveBeenCalled();
    });

    it("F2-AC4 rejects invalid input with a message and writes nothing", async () => {
      actAs(agentA);

      expect(await addNote(null, form({ leadId: rosa, body: "   " }))).toEqual({
        ok: false,
        error: "Write a note first.",
      });
      expect(
        await changeStatus(null, form({ leadId: rosa, status: "ARCHIVED" })),
      ).toEqual({ ok: false, error: "Choose a status." });
      expect(
        await logCall(null, form({ leadId: rosa, body: "x".repeat(2_001) })),
      ).toEqual({
        ok: false,
        error: "Call notes can be at most 2,000 characters.",
      });

      expect(await activities(rosa)).toEqual([]);
      expect(await lead(rosa)).toEqual({
        status: "NEW",
        lastContactedAt: null,
      });
      expect(refresh).not.toHaveBeenCalled();
    });
  });

  describe("access", () => {
    it("F2-AC1 another agent cannot note, call or change status on a lead, even with its real id", async () => {
      actAs(agentB);
      const notFound = { ok: false, error: "Lead not found." };

      expect(await addNote(null, form({ leadId: rosa, body: "Hi" }))).toEqual(
        notFound,
      );
      expect(await logCall(null, form({ leadId: rosa }))).toEqual(notFound);
      expect(
        await changeStatus(null, form({ leadId: rosa, status: "LOST" })),
      ).toEqual(notFound);

      expect(await activities(rosa)).toEqual([]);
      expect(await lead(rosa)).toEqual({
        status: "NEW",
        lastContactedAt: null,
      });
      expect(refresh).not.toHaveBeenCalled();
      expect(warnings()).toContain("auth.access_denied");
      expect(warnings()).toContain(rosa);
    });

    it("F2-AC1 an unknown lead id is not found", async () => {
      actAs(agentA);

      expect(
        await addNote(null, form({ leadId: "does-not-exist", body: "Hi" })),
      ).toEqual({ ok: false, error: "Lead not found." });
    });

    it("F2-AC1 a homebuyer is forbidden and a signed-out visitor must sign in", async () => {
      actAs(buyer);
      expect(await addNote(null, form({ leadId: rosa, body: "Hi" }))).toEqual({
        ok: false,
        error: "You do not have access to leads.",
      });

      actAs(null);
      expect(await logCall(null, form({ leadId: rosa }))).toEqual({
        ok: false,
        error: "Sign in to continue.",
      });

      expect(await activities(rosa)).toEqual([]);
      expect(refresh).not.toHaveBeenCalled();
    });

    it("F2-AC1 the broker can note, call and change status on any agent's lead", async () => {
      actAs(broker);

      expect(
        await addNote(
          null,
          form({ leadId: blair, body: "Asked Blake to follow up." }),
        ),
      ).toMatchObject({ ok: true });
      expect(await logCall(null, form({ leadId: blair }))).toMatchObject({
        ok: true,
      });
      expect(
        await changeStatus(null, form({ leadId: blair, status: "CONTACTED" })),
      ).toMatchObject({ ok: true });

      const entries = await activities(blair);
      expect(entries.map((entry) => entry.type).sort()).toEqual(
        ["CALL", "NOTE", "STATUS_CHANGE"].sort(),
      );
      expect(entries.every((entry) => entry.authorId === broker.id)).toBe(true);
      expect(await lead(blair)).toEqual({
        status: "CONTACTED",
        lastContactedAt: NOW,
      });
    });
  });
  // -------------------------------------------------------------------------
  // F1-AC8 to F1-AC10 and #14 A06: the listing page's "Request info" form.
  // Public: no session needed. The visitor's IP comes from x-forwarded-for.
  // -------------------------------------------------------------------------
  describe("F1 Request info", () => {
    let listing: string;
    let otherListing: string;
    const HOUR = 3_600_000;

    function fromIp(ip: string | null): void {
      vi.mocked(headers).mockResolvedValue(
        new Headers(
          ip === null ? {} : { "x-forwarded-for": `${ip}, 10.0.0.1` },
        ),
      );
    }

    function request(fields: Record<string, string> = {}): FormData {
      return form({
        listingId: listing,
        name: "Quinn Visitor",
        email: "quinn@example.test",
        phone: "555-010-0123",
        message: "Is the garage heated?",
        ...fields,
      });
    }

    const leadsFor = (email: string) =>
      db.lead.findMany({
        where: { email: { equals: email, mode: "insensitive" } },
        select: {
          id: true,
          name: true,
          phone: true,
          source: true,
          status: true,
          listingId: true,
          agentId: true,
          buyerId: true,
        },
      });

    beforeEach(async () => {
      listing = await createTestListing({
        agentProfileId: agentA.agentProfileId,
        address: "12 Oak Lane",
      });
      otherListing = await createTestListing({
        agentProfileId: agentB.agentProfileId,
        address: "9 Elm Court",
      });
      fromIp("203.0.113.7");
      // F4-AC4: with no routing rule, round-robin picks agent A, who has never had a
      // lead; agent B got one an hour ago. Fixed here, since ties go to the smaller id.
      await db.agentProfile.update({
        where: { id: agentB.agentProfileId ?? "" },
        data: { lastAssignedAt: new Date(NOW.getTime() - HOUR) },
      });
    });

    const lastAssigned = async (agent: TestUser) =>
      (
        await db.agentProfile.findUniqueOrThrow({
          where: { id: agent.agentProfileId ?? "" },
          select: { lastAssignedAt: true },
        })
      ).lastAssignedAt;

    it("F1-AC8 F4-AC4 creates a website lead for the listing, assigned by round-robin when no rule matches", async () => {
      const result = await requestInfo(null, request());

      expect(result).toEqual({ ok: true, data: { merged: false } });
      const [created] = await leadsFor("quinn@example.test");
      expect(created).toEqual({
        id: expect.any(String),
        name: "Quinn Visitor",
        phone: "555-010-0123",
        source: "WEBSITE",
        status: "NEW",
        listingId: listing,
        agentId: agentA.agentProfileId,
        buyerId: null,
      });
      const entries = await activities(created.id);
      expect(entries).toEqual([
        {
          type: "INQUIRY",
          body: "About 12 Oak Lane: Is the garage heated?",
          authorId: null,
          createdAt: NOW,
        },
      ]);
    });

    it("F4-AC3 assigns a new lead to the first matching routing rule's agent and moves their round-robin cursor", async () => {
      await db.routingRule.create({
        data: {
          priority: 1,
          cities: ["Pasadena"],
          agentId: agentB.agentProfileId ?? "",
        },
      });

      await requestInfo(null, request());

      const [created] = await leadsFor("quinn@example.test");
      expect(created.agentId).toBe(agentB.agentProfileId);
      expect(await lastAssigned(agentB)).toEqual(NOW);
    });

    it("F1-AC9 F4-AC4 a repeat request within 24 hours joins the lead without moving the round-robin (#18 security review #1)", async () => {
      await requestInfo(null, request());
      expect(await lastAssigned(agentA)).toEqual(NOW);

      vi.setSystemTime(new Date(NOW.getTime() + HOUR));
      expect(await requestInfo(null, request())).toEqual({
        ok: true,
        data: { merged: true },
      });

      expect(await lastAssigned(agentA)).toEqual(NOW);
      expect(await lastAssigned(agentB)).toEqual(
        new Date(NOW.getTime() - HOUR),
      );
    });

    it("F1-AC8 works for a signed-out visitor, without a phone", async () => {
      const result = await requestInfo(null, request({ phone: "" }));

      expect(result).toMatchObject({ ok: true });
      const [created] = await leadsFor("quinn@example.test");
      expect(created.phone).toBeNull();
    });

    it("F1-AC8 links the lead to a homebuyer account with the same email", async () => {
      await requestInfo(null, request({ email: "HANA@example.test" }));

      const [created] = await leadsFor("hana@example.test");
      expect(created.buyerId).toBe(buyer.id);
    });

    it("F1-AC8 never links the lead to an agent or broker account", async () => {
      await requestInfo(null, request({ email: "bo@example.test" }));

      const [created] = await leadsFor("bo@example.test");
      expect(created.buyerId).toBeNull();
    });

    it("F1-AC8 returns an error per invalid field and the typed values, and writes nothing", async () => {
      const result = await requestInfo(
        null,
        request({ name: " ", email: "nope", message: "" }),
      );

      expect(result).toEqual({
        ok: false,
        error: "Check the highlighted fields.",
        fieldErrors: {
          name: ["Enter your name."],
          email: ["Enter a valid email address."],
          message: ["Write a message."],
        },
        values: {
          name: " ",
          email: "nope",
          phone: "555-010-0123",
          message: "",
        },
      });
      expect(await db.lead.count()).toBe(2);
    });

    it("F1-AC8 refuses a listing that does not exist or is not active", async () => {
      const sold = await createTestListing({
        agentProfileId: agentA.agentProfileId,
        status: "SOLD",
      });

      for (const listingId of ["missing-listing", sold]) {
        expect(await requestInfo(null, request({ listingId }))).toMatchObject({
          ok: false,
          error: "This home is no longer available.",
        });
      }
      expect(await leadsFor("quinn@example.test")).toEqual([]);
    });

    it("F1-AC9 adds a second request within 24 hours to the same lead, even for another listing", async () => {
      await requestInfo(null, request());
      vi.setSystemTime(new Date(NOW.getTime() + 23 * HOUR));

      const result = await requestInfo(
        null,
        request({
          listingId: otherListing,
          email: "Quinn@Example.test",
          message: "Also this one?",
        }),
      );

      expect(result).toEqual({ ok: true, data: { merged: true } });
      const found = await leadsFor("quinn@example.test");
      expect(found).toHaveLength(1);
      expect(found[0].agentId).toBe(agentA.agentProfileId);
      expect(
        (await activities(found[0].id)).map((entry) => entry.body),
      ).toEqual([
        "About 12 Oak Lane: Is the garage heated?",
        "About 9 Elm Court: Also this one?",
      ]);
    });

    it("F1-AC9 merges into an existing lead whose email differs only in case", async () => {
      const existing = await createTestLead({
        agentProfileId: agentB.agentProfileId,
        name: "Quinn Visitor",
        email: "QUINN@example.test",
        activities: [
          { type: "INQUIRY", createdAt: new Date(NOW.getTime() - HOUR) },
        ],
      });

      expect(await requestInfo(null, request())).toEqual({
        ok: true,
        data: { merged: true },
      });
      expect((await leadsFor("quinn@example.test")).map((l) => l.id)).toEqual([
        existing,
      ]);
    });

    it("F1-AC9 creates a new lead when the last request was more than 24 hours ago", async () => {
      await requestInfo(null, request());
      vi.setSystemTime(new Date(NOW.getTime() + 24 * HOUR + 1));

      expect(await requestInfo(null, request())).toEqual({
        ok: true,
        data: { merged: false },
      });
      expect(await leadsFor("quinn@example.test")).toHaveLength(2);
    });

    it("F1-AC10 ignores a forged agent or source and stores HTML as plain text", async () => {
      const message = '<script>alert("x")</script>';
      await requestInfo(
        null,
        request({
          message,
          agentId: agentB.agentProfileId ?? "",
          source: "MANUAL",
        }),
      );

      const [created] = await leadsFor("quinn@example.test");
      expect(created.agentId).toBe(agentA.agentProfileId);
      expect(created.source).toBe("WEBSITE");
      expect((await activities(created.id))[0].body).toBe(
        `About 12 Oak Lane: ${message}`,
      );
    });

    it("#14 A06 refuses the 6th request from one IP within 10 minutes, and writes nothing for it", async () => {
      for (let i = 0; i < 5; i += 1) {
        expect(
          await requestInfo(null, request({ email: `v${i}@example.test` })),
        ).toMatchObject({ ok: true });
      }

      expect(
        await requestInfo(null, request({ email: "v5@example.test" })),
      ).toEqual({
        ok: false,
        error: "Too many requests. Please try again in a few minutes.",
      });
      expect(await leadsFor("v5@example.test")).toEqual([]);
    });

    it("#14 A06 counts each IP separately and resets after 10 minutes", async () => {
      for (let i = 0; i < 5; i += 1) {
        await requestInfo(null, request({ email: `v${i}@example.test` }));
      }

      fromIp("198.51.100.4");
      expect(
        await requestInfo(null, request({ email: "other@example.test" })),
      ).toMatchObject({ ok: true });

      fromIp("203.0.113.7");
      vi.setSystemTime(new Date(NOW.getTime() + 10 * 60_000));
      expect(
        await requestInfo(null, request({ email: "later@example.test" })),
      ).toMatchObject({ ok: true });
    });

    it("#14 A06 does not count invalid submissions", async () => {
      for (let i = 0; i < 6; i += 1) {
        await requestInfo(null, request({ email: "bad" }));
      }

      expect(await requestInfo(null, request())).toMatchObject({ ok: true });
    });

    it("F1-AC9 requests from one email at the same moment make one lead", async () => {
      // A burst of 5 (the rate limit's max) all at once, like a double-click or a script.
      const results = await Promise.all(
        [1, 2, 3, 4, 5].map((n) =>
          requestInfo(null, request({ message: `Message ${n}` })),
        ),
      );

      expect(results).toEqual(
        results.map(() => ({ ok: true, data: expect.anything() })),
      );
      const found = await leadsFor("quinn@example.test");
      expect(found).toHaveLength(1);
      expect(await activities(found[0].id)).toHaveLength(5);
    });

    it("F1-AC8 links a homebuyer only on an exact email match, so _ is not a wildcard", async () => {
      await createSignedInUser({
        name: "Bob Buyer",
        email: "bob@example.test",
        role: "HOMEBUYER",
      });

      await requestInfo(null, request({ email: "bo_@example.test" }));

      const [created] = await leadsFor("bo_@example.test");
      expect(created.buyerId).toBeNull();
    });

    it("#14 A09 logs a rate-limit refusal with the form and IP, never the message or email", async () => {
      for (let i = 0; i < 6; i += 1) {
        await requestInfo(
          null,
          request({ email: `v${i}@example.test`, message: "Secret note" }),
        );
      }

      const logged = warnings();
      expect(logged).toContain('"type":"form.rate_limited"');
      expect(logged).toContain('"resource":"form:request-info"');
      expect(logged).toContain('"ip":"203.0.113.7"');
      expect(logged).not.toContain("Secret note");
      expect(logged).not.toContain("v5@example.test");
    });

    it("#14 A06 still works when the request has no forwarded IP", async () => {
      fromIp(null);

      expect(await requestInfo(null, request())).toMatchObject({ ok: true });
    });
  });
});
