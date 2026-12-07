import { describe, expect, it } from "vitest";

import { type LeadScoreRow, toScoreInput } from "@/lib/domain/lead-score-input";
import { scoreLead } from "@/lib/domain/lead-scoring";

const NOW = new Date("2026-11-19T18:00:00.000Z");
const DAY = 86_400_000;
const ago = (days: number) => new Date(NOW.getTime() - days * DAY);

/** A lead with no buyer account and one inquiry; tests override what they need. */
function row(overrides: Partial<LeadScoreRow> = {}): LeadScoreRow {
  return {
    status: "NEW",
    phone: null,
    activities: [{ type: "INQUIRY", createdAt: ago(10) }],
    buyer: null,
    ...overrides,
  };
}

describe("toScoreInput", () => {
  it("F2-AC5 counts only INQUIRY activities as Request info submissions", () => {
    const input = toScoreInput(
      row({
        activities: [
          { type: "INQUIRY", createdAt: ago(3) },
          { type: "NOTE", createdAt: ago(2) },
          { type: "CALL", createdAt: ago(1) },
          { type: "INQUIRY", createdAt: ago(5) },
          { type: "SAVED_HOME", createdAt: ago(1) },
          { type: "SHOWING_REQUESTED", createdAt: ago(1) },
        ],
      }),
    );

    expect(input.inquiries).toEqual([{ at: ago(3) }, { at: ago(5) }]);
  });

  it("F2-AC5 reads saved homes and showings from the buyer account, not the timeline", () => {
    const input = toScoreInput(
      row({
        buyer: {
          savedListings: [{ savedAt: ago(4) }, { savedAt: ago(6) }],
          showings: [
            { createdAt: ago(2), status: "CANCELLED" },
            { createdAt: ago(1), status: "REQUESTED" },
          ],
        },
      }),
    );

    expect(input.savedHomes).toEqual([
      { savedAt: ago(4) },
      { savedAt: ago(6) },
    ]);
    expect(input.showingRequests).toEqual([
      { requestedAt: ago(2), status: "CANCELLED" },
      { requestedAt: ago(1), status: "REQUESTED" },
    ]);
  });

  it("F2-AC5 a lead without a buyer account has no saved homes or showings", () => {
    const input = toScoreInput(row());

    expect(input.savedHomes).toEqual([]);
    expect(input.showingRequests).toEqual([]);
  });

  it("F2-AC5 passes status and phone through", () => {
    const input = toScoreInput(row({ status: "SHOWING", phone: "555-0100" }));

    expect(input.status).toBe("SHOWING");
    expect(input.phone).toBe("555-0100");
  });

  it("F2-AC5 a mapped lead scores by the PRD rules", () => {
    // Latest activity 1 day ago (30) + live showing (25) + 2 saves (10)
    // + 1 inquiry (10) + phone (10) = 85.
    const input = toScoreInput(
      row({
        phone: "555-0100",
        activities: [{ type: "INQUIRY", createdAt: ago(9) }],
        buyer: {
          savedListings: [{ savedAt: ago(8) }, { savedAt: ago(7) }],
          showings: [{ createdAt: ago(1), status: "CONFIRMED" }],
        },
      }),
    );

    expect(scoreLead(input, NOW)).toBe(85);
  });
});
