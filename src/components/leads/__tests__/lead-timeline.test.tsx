import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LeadTimeline } from "@/components/leads/lead-timeline";
import type { TimelineEntry } from "@/server/leads";

/** Already newest first (the DAL sorts, F2-AC3). Fictional people. */
const ENTRIES: TimelineEntry[] = [
  {
    id: "a3",
    type: "STATUS_CHANGE",
    body: "NEW → UNDER_CONTRACT",
    // 10:00 AM PST.
    createdAt: new Date("2026-12-03T18:00:00Z"),
    authorName: "Avery Agent",
  },
  {
    id: "a2",
    type: "NOTE",
    body: "<b>Prefers</b> mornings.",
    // 9:30 AM PDT.
    createdAt: new Date("2026-07-01T16:30:00Z"),
    authorName: "Bo Broker",
  },
  {
    id: "a1",
    type: "INQUIRY",
    body: "Is it near a park?",
    createdAt: new Date("2026-06-30T16:30:00Z"),
    authorName: null,
  },
];

const html = renderToStaticMarkup(<LeadTimeline entries={ENTRIES} />);

describe("LeadTimeline", () => {
  it("F2-AC3 is a list in the order given, newest first", () => {
    expect(html).toContain("<ol");
    const positions = ["Status changed", "Note", "Inquiry"].map((label) =>
      html.indexOf(`>${label}<`),
    );

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("F2-AC3 F2-AC4 shows each entry's author and time in Los Angeles", () => {
    expect(html).toContain("by Avery Agent");
    expect(html).toContain("by Bo Broker");
    expect(html).toMatch(/datetime="2026-12-03T18:00:00.000Z"/i);
    expect(html).toMatch(/Dec 3, 2026, 10:00\sAM/);
    expect(html).toMatch(/Jul 1, 2026, 9:30\sAM/);
  });

  it("F2-AC3 shows a status change with readable status names", () => {
    expect(html).toContain("New → Under Contract");
    expect(html).not.toContain("UNDER_CONTRACT");
  });

  it("F2-AC3 shows a status change whose text is not two statuses as stored", () => {
    const odd = renderToStaticMarkup(
      <LeadTimeline
        entries={[{ ...ENTRIES[0], body: "NEW → SOMETHING_ELSE" }]}
      />,
    );

    expect(odd).toContain("NEW → SOMETHING_ELSE");
  });

  it("F2-AC3 shows entry text as plain text, so markup in it never runs", () => {
    expect(html).not.toContain("<b>Prefers</b>");
    expect(html).toContain("&lt;b&gt;Prefers&lt;/b&gt; mornings.");
  });

  it("F2-AC3 an entry without an author, such as an inquiry, shows no author", () => {
    const single = renderToStaticMarkup(
      <LeadTimeline entries={[ENTRIES[2]]} />,
    );

    expect(single).toContain("Is it near a park?");
    expect(single).not.toContain("by ");
  });

  it("F2-AC3 says so when there is no activity yet", () => {
    const empty = renderToStaticMarkup(<LeadTimeline entries={[]} />);

    expect(empty).toContain("No activity yet.");
    expect(empty).not.toContain("<ol");
  });
});
