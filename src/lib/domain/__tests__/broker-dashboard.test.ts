import { describe, expect, it } from "vitest";

import {
  buildBrokerDashboard,
  type DashboardAgent,
  type DashboardLead,
  type DashboardShowing,
  isInBrokerageWeek,
  median,
} from "@/lib/domain/broker-dashboard";

/** 10:00am Thursday Dec 3 in Los Angeles. Its week runs Mon Nov 30 to Sun Dec 6. */
const NOW = new Date("2026-12-03T18:00:00.000Z");
const HOUR = 3_600_000;
const at = (iso: string) => new Date(iso);

const AGENTS: DashboardAgent[] = [
  { id: "a", name: "Avery Agent", active: true },
  { id: "b", name: "Blake Agent", active: true },
  { id: "c", name: "Casey Agent", active: false },
];

function lead(overrides: Partial<DashboardLead>): DashboardLead {
  return {
    agentId: "a",
    status: "NEW",
    createdAt: at("2026-11-01T18:00:00Z"),
    firstContactAt: null,
    ...overrides,
  };
}

function showing(overrides: Partial<DashboardShowing>): DashboardShowing {
  return {
    agentId: "a",
    startsAt: at("2026-12-04T18:00:00Z"),
    status: "CONFIRMED",
    ...overrides,
  };
}

const build = (input: {
  leads?: DashboardLead[];
  showings?: DashboardShowing[];
  agents?: DashboardAgent[];
}) =>
  buildBrokerDashboard(
    {
      leads: input.leads ?? [],
      showings: input.showings ?? [],
      agents: input.agents ?? AGENTS,
    },
    NOW,
  );

describe("isInBrokerageWeek", () => {
  it("F4-AC2 starts the week at midnight Monday in Los Angeles", () => {
    // 11:59pm Sunday Nov 29, then 12:00am Monday Nov 30 (PST is UTC-8).
    expect(isInBrokerageWeek(at("2026-11-30T07:59:59Z"), NOW)).toBe(false);
    expect(isInBrokerageWeek(at("2026-11-30T08:00:00Z"), NOW)).toBe(true);
  });

  it("F4-AC2 ends the week at the end of Sunday in Los Angeles", () => {
    expect(isInBrokerageWeek(at("2026-12-07T07:59:59Z"), NOW)).toBe(true);
    expect(isInBrokerageWeek(at("2026-12-07T08:00:00Z"), NOW)).toBe(false);
  });

  it("F4-AC2 counts later this week, not just the days so far", () => {
    expect(isInBrokerageWeek(at("2026-12-05T20:00:00Z"), NOW)).toBe(true);
  });

  it("F4-AC2 uses Sunday's own week when now is a Sunday", () => {
    const sunday = at("2026-12-06T20:00:00Z");
    expect(isInBrokerageWeek(at("2026-11-30T08:00:00Z"), sunday)).toBe(true);
    expect(isInBrokerageWeek(at("2026-12-07T08:00:00Z"), sunday)).toBe(false);
  });
});

describe("median", () => {
  it("F4-AC2 is null for no values", () => {
    expect(median([])).toBeNull();
  });

  it("F4-AC2 is the middle value of an odd count, in any order", () => {
    expect(median([9, 1, 5])).toBe(5);
  });

  it("F4-AC2 averages the two middle values of an even count", () => {
    expect(median([4, 1, 10, 2])).toBe(3);
  });
});

describe("buildBrokerDashboard", () => {
  it("F4-AC2 counts the leads created this week", () => {
    const dashboard = build({
      leads: [
        lead({ createdAt: at("2026-11-30T08:00:00Z") }),
        lead({ createdAt: at("2026-12-03T17:00:00Z") }),
        lead({ createdAt: at("2026-11-30T07:00:00Z") }),
      ],
    });

    expect(dashboard.newLeadsThisWeek).toBe(2);
  });

  it("F4-AC2 counts leads by status, with zero for unused statuses", () => {
    const dashboard = build({
      leads: [
        lead({ status: "NEW" }),
        lead({ status: "NEW" }),
        lead({ status: "CLOSED" }),
      ],
    });

    expect(dashboard.leadsByStatus).toEqual({
      NEW: 2,
      CONTACTED: 0,
      SHOWING: 0,
      UNDER_CONTRACT: 0,
      CLOSED: 1,
      LOST: 0,
    });
  });

  it("F4-AC2 gives the median time from a lead's creation to its first call", () => {
    const created = at("2026-12-01T18:00:00Z");
    const after = (hours: number) => new Date(created.getTime() + hours * HOUR);
    const dashboard = build({
      leads: [
        lead({ createdAt: created, firstContactAt: after(1) }),
        lead({ createdAt: created, firstContactAt: after(3) }),
        lead({ createdAt: created, firstContactAt: after(8) }),
        lead({ createdAt: created, firstContactAt: null }),
      ],
    });

    expect(dashboard.medianFirstContactMs).toBe(3 * HOUR);
  });

  it("F4-AC2 has no median time to first contact when nobody was called", () => {
    expect(build({ leads: [lead({})] }).medianFirstContactMs).toBeNull();
  });

  it("F4-AC2 has one row per agent, by name, inactive agents included", () => {
    const dashboard = build({
      agents: [
        { id: "b", name: "Blake Agent", active: true },
        { id: "c", name: "Casey Agent", active: false },
        { id: "a", name: "Avery Agent", active: true },
      ],
    });

    expect(
      dashboard.agents.map(({ name, active }) => ({ name, active })),
    ).toEqual([
      { name: "Avery Agent", active: true },
      { name: "Blake Agent", active: true },
      { name: "Casey Agent", active: false },
    ]);
  });

  it("F4-AC2 gives each agent's active leads, % contacted and closed deals", () => {
    const called = at("2026-11-02T18:00:00Z");
    const dashboard = build({
      leads: [
        lead({ status: "NEW" }),
        lead({ status: "CONTACTED", firstContactAt: called }),
        lead({ status: "UNDER_CONTRACT", firstContactAt: called }),
        lead({ status: "CLOSED", firstContactAt: called }),
        lead({ status: "LOST" }),
        lead({ agentId: "b", status: "NEW" }),
      ],
    });
    const [avery, blake, casey] = dashboard.agents;

    expect(avery).toMatchObject({
      agentId: "a",
      activeLeads: 3,
      contactedPercent: 60,
      closedDeals: 1,
    });
    expect(blake).toMatchObject({
      activeLeads: 1,
      contactedPercent: 0,
      closedDeals: 0,
    });
    expect(casey).toMatchObject({
      activeLeads: 0,
      contactedPercent: null,
      closedDeals: 0,
    });
  });

  it("F4-AC2 rounds % contacted to a whole number", () => {
    const called = at("2026-11-02T18:00:00Z");
    const dashboard = build({
      leads: [lead({ firstContactAt: called }), lead({}), lead({})],
    });

    expect(dashboard.agents[0]?.contactedPercent).toBe(33);
  });

  it("F4-AC2 counts requested and confirmed showings this week, per agent", () => {
    const dashboard = build({
      showings: [
        showing({ status: "REQUESTED" }),
        showing({ status: "CONFIRMED" }),
        showing({ status: "DECLINED" }),
        showing({ status: "CANCELLED" }),
        showing({ startsAt: at("2026-12-08T18:00:00Z") }),
        showing({ agentId: "b" }),
      ],
    });

    expect(dashboard.agents.map((row) => row.showingsThisWeek)).toEqual([
      2, 1, 0,
    ]);
  });

  it("F4-AC2 has zeros and no rows for an empty brokerage", () => {
    const dashboard = build({ agents: [] });

    expect(dashboard.newLeadsThisWeek).toBe(0);
    expect(dashboard.medianFirstContactMs).toBeNull();
    expect(dashboard.agents).toEqual([]);
  });
});
