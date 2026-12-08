import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LeadTable } from "@/components/leads/lead-table";
import type { LeadListItem } from "@/server/leads";

/** A fictional lead. 18:00 UTC is 10:00 AM in Los Angeles. */
const ROSA: LeadListItem = {
  id: "lead-1",
  name: "Rosa Diaz",
  email: "rosa@example.test",
  status: "UNDER_CONTRACT",
  score: 40,
  band: "WARM",
  lastActivityAt: new Date("2026-12-03T18:00:00Z"),
  agentName: "Avery Agent",
};

const render = (
  leads: LeadListItem[],
  options: { showAgent?: boolean; filtered?: boolean } = {},
) =>
  renderToStaticMarkup(
    <LeadTable
      leads={leads}
      showAgent={options.showAgent ?? false}
      filtered={options.filtered ?? false}
    />,
  );

describe("LeadTable", () => {
  it("F2-AC2 has name, status, score, band and last activity columns", () => {
    const html = render([ROSA]);

    for (const column of ["Name", "Status", "Score", "Band", "Last activity"]) {
      expect(html, column).toMatch(
        new RegExp(`<th[^>]*scope="col"[^>]*>${column}</th>`),
      );
    }
    expect(html).not.toMatch(/<th[^>]*>Agent<\/th>/);
    expect(html).not.toContain("Avery Agent");
  });

  it("F2-AC2 shows a lead's name as a link, email, status, score, band and last activity in LA time", () => {
    const html = render([ROSA]);

    expect(html).toMatch(
      /<a[^>]*href="\/agent\/leads\/lead-1"[^>]*>Rosa Diaz<\/a>/,
    );
    expect(html).toContain("rosa@example.test");
    expect(html).toContain("Under Contract");
    expect(html).toMatch(/>40</);
    expect(html).toContain("Warm");
    expect(html).toMatch(/datetime="2026-12-03T18:00:00.000Z"/i);
    expect(html).toMatch(/Dec 3, 2026, 10:00\sAM/);
  });

  it("F2-AC2 says when a lead has no activity yet", () => {
    expect(render([{ ...ROSA, lastActivityAt: null }])).toContain(
      "No activity yet",
    );
  });

  it("F2-AC1 shows the broker an Agent column", () => {
    const html = render([ROSA], { showAgent: true });

    expect(html).toMatch(/<th[^>]*scope="col"[^>]*>Agent<\/th>/);
    expect(html).toContain("Avery Agent");
  });

  it("F2-AC6 shows each band in words, not only by color", () => {
    const html = render([
      { ...ROSA, id: "hot", score: 85, band: "HOT" },
      { ...ROSA, id: "cold", score: 10, band: "COLD" },
    ]);

    expect(html).toContain("Hot");
    expect(html).toContain("Cold");
  });

  it("F2-AC2 says nothing matched and offers Clear filters when filtered", () => {
    const html = render([], { filtered: true });

    expect(html).toContain("No leads match these filters.");
    expect(html).toMatch(
      /<a[^>]*href="\/agent\/leads"[^>]*>Clear filters<\/a>/,
    );
    expect(html).not.toContain("<table");
  });

  it("F2-AC2 says there are no leads yet when nothing is filtered", () => {
    const html = render([]);

    expect(html).toContain("No leads yet.");
    expect(html).not.toContain("Clear filters");
  });

  it("F2-AC2 shows lead names and emails as plain text", () => {
    const html = render([
      { ...ROSA, name: "<script>alert(1)</script>", email: "<b>x</b>" },
    ]);

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>x</b>");
    expect(html).toContain("&lt;script&gt;");
  });
});
