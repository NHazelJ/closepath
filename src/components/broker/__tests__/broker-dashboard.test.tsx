import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BrokerDashboardView } from "@/components/broker/broker-dashboard";
import type { BrokerDashboard } from "@/lib/domain/broker-dashboard";

const HOUR = 3_600_000;

/** Fictional team numbers. */
const DASHBOARD: BrokerDashboard = {
  newLeadsThisWeek: 7,
  leadsByStatus: {
    NEW: 4,
    CONTACTED: 3,
    SHOWING: 2,
    UNDER_CONTRACT: 1,
    CLOSED: 5,
    LOST: 0,
  },
  medianFirstContactMs: 2.5 * HOUR,
  agents: [
    {
      agentId: "a",
      name: "Avery Agent",
      active: true,
      activeLeads: 6,
      contactedPercent: 83,
      showingsThisWeek: 2,
      closedDeals: 3,
    },
    {
      agentId: "c",
      name: "Casey Agent",
      active: false,
      activeLeads: 0,
      contactedPercent: null,
      showingsThisWeek: 0,
      closedDeals: 0,
    },
  ],
};

const render = (dashboard: BrokerDashboard = DASHBOARD) =>
  renderToStaticMarkup(<BrokerDashboardView dashboard={dashboard} />);

/** The text of an element, tags removed. */
const text = (html: string) => html.replace(/<[^>]+>/g, " ");

describe("BrokerDashboardView", () => {
  it("F4-AC2 shows new leads this week and the median time to first contact", () => {
    const html = text(render());

    expect(html).toMatch(/New leads this week\s+7/);
    expect(html).toMatch(/Median time to first contact\s+2 h 30 min/);
  });

  it("F4-AC2 says so when no lead has been called yet", () => {
    const html = text(render({ ...DASHBOARD, medianFirstContactMs: null }));

    expect(html).toMatch(/Median time to first contact\s+No calls yet/);
  });

  it("F4-AC2 lists leads by status with the PRD's names", () => {
    const html = text(render());

    expect(html).toMatch(/New\s+4/);
    expect(html).toMatch(/Under Contract\s+1/);
    expect(html).toMatch(/Lost\s+0/);
  });

  it("F4-AC2 has a table row per agent with each column", () => {
    const html = render();

    expect(html).toMatch(/<table/);
    for (const column of [
      "Agent",
      "Active leads",
      "% contacted",
      "Showings this week",
      "Closed deals",
    ]) {
      expect(html).toMatch(new RegExp(`<th scope="col"[^>]*>${column}</th>`));
    }
    expect(text(html)).toMatch(/Avery Agent\s+6\s+83%\s+2\s+3/);
  });

  it("F4-AC2 marks inactive agents and shows a dash for no leads", () => {
    expect(text(render())).toMatch(/Casey Agent\s+\(inactive\)\s+0\s+—/);
  });

  it("F4-AC2 has an empty state when there are no agents", () => {
    expect(text(render({ ...DASHBOARD, agents: [] }))).toContain(
      "No agents yet.",
    );
  });
});
