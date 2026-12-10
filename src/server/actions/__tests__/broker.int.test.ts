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

import { reassign } from "@/server/actions/broker";
import { db } from "@/server/db";
import {
  createSignedInUser,
  createTestLead,
  type TestUser,
} from "@/server/test-utils/fixtures";
import { resetTables } from "@/server/test-utils/reset-db";

// The action reads the session from the request headers; each test picks whose they are.
vi.mock("next/headers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/headers")>()),
  headers: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

function actAs(user: TestUser | null): void {
  vi.mocked(headers).mockResolvedValue(user?.headers ?? new Headers());
}

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

describe("F4 broker actions (integration)", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let agentA: TestUser;
  let agentB: TestUser;
  let broker: TestUser;
  let rosa: string;
  let toB: FormData;

  beforeEach(async () => {
    await resetTables(db, "all");
    vi.mocked(refresh).mockClear();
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
    rosa = await createTestLead({
      agentProfileId: agentA.agentProfileId,
      name: "Rosa Diaz",
      email: "rosa@example.test",
    });
    toB = form({ leadId: rosa, agentId: agentB.agentProfileId ?? "" });
  });

  afterEach(() => {
    warn.mockRestore();
  });

  afterAll(async () => {
    await resetTables(db, "all");
    await db.$disconnect();
  });

  it("F4-AC6 the broker reassigns a lead, and the page refreshes", async () => {
    actAs(broker);
    const result = await reassign(null, toB);

    expect(result.ok).toBe(true);
    expect(refresh).toHaveBeenCalledOnce();
    const lead = await db.lead.findUniqueOrThrow({ where: { id: rosa } });
    expect(lead.agentId).toBe(agentB.agentProfileId);
  });

  it("F4-AC6 asks for an agent when none is chosen, without writing", async () => {
    actAs(broker);
    const result = await reassign(null, form({ leadId: rosa, agentId: "" }));

    expect(result).toEqual({ ok: false, error: "Choose an agent." });
    expect(refresh).not.toHaveBeenCalled();
    expect(await db.leadActivity.count()).toBe(0);
  });

  it("F4-AC6 explains why an inactive agent is refused", async () => {
    await db.agentProfile.update({
      where: { id: agentB.agentProfileId ?? "" },
      data: { active: false },
    });
    actAs(broker);

    expect(await reassign(null, toB)).toEqual({
      ok: false,
      error: "That agent is inactive and can't receive leads.",
    });
  });

  it("F4-AC1 an agent is told only the broker can reassign leads", async () => {
    actAs(agentA);

    expect(await reassign(null, toB)).toEqual({
      ok: false,
      error: "Only the broker can reassign leads.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});
