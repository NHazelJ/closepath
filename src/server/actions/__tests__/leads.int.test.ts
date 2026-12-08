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

import { addNote, changeStatus, logCall } from "@/server/actions/leads";
import { db } from "@/server/db";
import {
  createSignedInUser,
  createTestLead,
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
});
