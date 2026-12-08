import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CallList } from "@/components/leads/call-list";
import type { LeadListItem } from "@/server/leads";

/** Fictional leads, already in call order (the DAL orders them, F2-AC7). */
const lead = (id: string, name: string, score: number): LeadListItem => ({
  id,
  name,
  email: `${id}@example.test`,
  status: "NEW",
  score,
  band: score >= 70 ? "HOT" : score >= 40 ? "WARM" : "COLD",
  lastActivityAt: null,
  agentName: "Avery Agent",
});

describe("CallList", () => {
  it("F2-AC7 is headed Today's call list", () => {
    const html = renderToStaticMarkup(<CallList leads={[]} />);

    expect(html).toMatch(/<h2[^>]*>Today(?:&#x27;|')s call list<\/h2>/);
  });

  it("F2-AC7 lists the leads in the order given, as a numbered list with links", () => {
    const html = renderToStaticMarkup(
      <CallList
        leads={[lead("a", "Rosa Diaz", 85), lead("b", "Mina Rossi", 40)]}
      />,
    );

    expect(html).toContain("<ol");
    expect(html).toMatch(/<a[^>]*href="\/agent\/leads\/a"[^>]*>Rosa Diaz<\/a>/);
    expect(html).toMatch(
      /<a[^>]*href="\/agent\/leads\/b"[^>]*>Mina Rossi<\/a>/,
    );
    expect(html.indexOf("Rosa Diaz")).toBeLessThan(html.indexOf("Mina Rossi"));
  });

  it("F2-AC7 shows each lead's score and band", () => {
    const html = renderToStaticMarkup(
      <CallList leads={[lead("a", "Rosa Diaz", 85)]} />,
    );

    expect(html).toMatch(/>85</);
    expect(html).toContain("Hot");
  });

  it("F2-AC7 says so when everyone has been contacted today", () => {
    const html = renderToStaticMarkup(<CallList leads={[]} />);

    expect(html).toContain("No one left to call today.");
    expect(html).not.toContain("<ol");
  });
});
