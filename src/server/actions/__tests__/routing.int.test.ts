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

import { createRule, deleteRule, moveRule } from "@/server/actions/routing";
import { db } from "@/server/db";
import {
  createSignedInUser,
  type TestUser,
} from "@/server/test-utils/fixtures";
import { resetTables } from "@/server/test-utils/reset-db";

// The actions read the session from the request headers; each test picks whose they are.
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

describe("F4 routing actions (integration)", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let avery: TestUser;
  let broker: TestUser;
  let agentId: string;

  beforeEach(async () => {
    await resetTables(db, "all");
    vi.mocked(refresh).mockClear();
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    avery = await createSignedInUser({
      name: "Avery Agent",
      email: "avery@example.test",
      role: "AGENT",
    });
    broker = await createSignedInUser({
      name: "Bo Broker",
      email: "bo@example.test",
      role: "BROKER",
    });
    agentId = avery.agentProfileId ?? "";
  });

  afterEach(() => {
    warn.mockRestore();
  });

  afterAll(async () => {
    await resetTables(db, "all");
    await db.$disconnect();
  });

  it("F4-AC3 the broker adds a rule from the form, and the page refreshes", async () => {
    actAs(broker);
    const result = await createRule(
      null,
      form({
        cities: "Pasadena, Glendale",
        minPrice: "",
        maxPrice: "900000",
        agentId,
      }),
    );

    expect(result.ok).toBe(true);
    expect(refresh).toHaveBeenCalledOnce();
    expect(
      await db.routingRule.findFirstOrThrow({
        select: {
          priority: true,
          cities: true,
          minPrice: true,
          maxPrice: true,
        },
      }),
    ).toEqual({
      priority: 1,
      cities: ["Pasadena", "Glendale"],
      minPrice: null,
      maxPrice: 900_000,
    });
  });

  it("F4-AC3 returns the invalid field with its message, without writing", async () => {
    actAs(broker);
    const result = await createRule(
      null,
      form({ cities: "", minPrice: "900000", maxPrice: "500000", agentId }),
    );

    expect(result).toEqual({
      ok: false,
      error: "Max price must be at least the min price.",
      field: "maxPrice",
    });
    expect(await db.routingRule.count()).toBe(0);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("F4-AC3 moves and deletes rules", async () => {
    const first = await db.routingRule.create({
      data: { priority: 1, cities: ["Pasadena"], agentId },
    });
    const second = await db.routingRule.create({
      data: { priority: 2, cities: ["Glendale"], agentId },
    });
    actAs(broker);

    expect(
      (await moveRule(null, form({ ruleId: second.id, direction: "up" }))).ok,
    ).toBe(true);
    expect(
      (await db.routingRule.findUniqueOrThrow({ where: { id: first.id } }))
        .priority,
    ).toBe(2);

    expect(
      await moveRule(null, form({ ruleId: first.id, direction: "down" })),
    ).toEqual({ ok: false, error: "That rule is already last." });

    expect((await deleteRule(null, form({ ruleId: first.id }))).ok).toBe(true);
    expect(await db.routingRule.count()).toBe(1);
  });

  it("F4-AC1 an agent is told only the broker can change routing", async () => {
    actAs(avery);

    expect(
      await createRule(null, form({ cities: "Pasadena", agentId })),
    ).toEqual({ ok: false, error: "Only the broker can change routing." });
    expect(await db.routingRule.count()).toBe(0);
  });
});
