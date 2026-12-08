import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LeadSummary } from "@/components/leads/lead-summary";
import type { LeadDetail } from "@/server/leads";

/** A fictional lead. */
const LEAD: LeadDetail = {
  id: "lead-1",
  name: "Rosa Diaz",
  email: "rosa@example.test",
  phone: "555-0101",
  status: "SHOWING",
  score: 85,
  band: "HOT",
  lastContactedAt: null,
  createdAt: new Date("2026-11-20T18:00:00Z"),
  agentName: "Avery Agent",
  listing: { id: "listing-1", address: "8489 Somerset Road", city: "Pasadena" },
  timeline: [],
};

describe("LeadSummary", () => {
  it("F2-AC3 heads the lead page with the lead's name and contact links", () => {
    const html = renderToStaticMarkup(<LeadSummary lead={LEAD} />);

    expect(html).toMatch(/<h1[^>]*>Rosa Diaz<\/h1>/);
    expect(html).toMatch(/<a[^>]*href="mailto:rosa@example.test"/);
    expect(html).toMatch(/<a[^>]*href="tel:555-0101"/);
  });

  it("F2-AC3 shows the status, score, band and assigned agent", () => {
    const html = renderToStaticMarkup(<LeadSummary lead={LEAD} />);

    expect(html).toContain("Showing");
    expect(html).toMatch(/>85</);
    expect(html).toContain("Hot");
    expect(html).toContain("Avery Agent");
  });

  it("F2-AC3 links the listing the lead asked about", () => {
    const html = renderToStaticMarkup(<LeadSummary lead={LEAD} />);

    expect(html).toMatch(
      /<a[^>]*href="\/listings\/listing-1"[^>]*>8489 Somerset Road<\/a>/,
    );
  });

  it("F2-AC3 handles a lead with no phone, no listing and no contact yet", () => {
    const html = renderToStaticMarkup(
      <LeadSummary lead={{ ...LEAD, phone: null, listing: null }} />,
    );

    expect(html).toContain("No phone");
    expect(html).not.toContain("tel:");
    expect(html).not.toContain("/listings/");
    expect(html).toContain("Not contacted yet");
  });

  it("F2-AC3 shows when the lead was last contacted, in Los Angeles time", () => {
    const html = renderToStaticMarkup(
      <LeadSummary
        lead={{ ...LEAD, lastContactedAt: new Date("2026-12-03T18:00:00Z") }}
      />,
    );

    expect(html).toMatch(/Dec 3, 2026, 10:00\sAM/);
  });
});
