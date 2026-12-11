import { describe, expect, it } from "vitest";

import { MERGE_WINDOW_MS, findLeadToMerge } from "@/lib/domain/lead-merge";

const NOW = new Date("2026-12-08T18:00:00.000Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const HOUR = 3_600_000;

const lead = (
  id: string,
  lastInquiryAt: Date | null,
  email = "avery@example.com",
) => ({ id, email, lastInquiryAt });

describe("findLeadToMerge", () => {
  it("F1-AC9 merges into a lead with the same email that asked within 24 hours", () => {
    expect(
      findLeadToMerge([lead("a", ago(2 * HOUR))], "avery@example.com", NOW),
    ).toBe("a");
  });

  it("F1-AC9 matches the email case-insensitively", () => {
    expect(
      findLeadToMerge(
        [lead("a", ago(HOUR), "Avery@Example.com")],
        "avery@example.COM",
        NOW,
      ),
    ).toBe("a");
  });

  it("F1-AC9 still merges at exactly 24 hours", () => {
    expect(
      findLeadToMerge(
        [lead("a", ago(MERGE_WINDOW_MS))],
        "avery@example.com",
        NOW,
      ),
    ).toBe("a");
  });

  it("F1-AC9 creates a new lead 1 ms after 24 hours", () => {
    expect(
      findLeadToMerge(
        [lead("a", ago(MERGE_WINDOW_MS + 1))],
        "avery@example.com",
        NOW,
      ),
    ).toBeNull();
  });

  it("F1-AC9 ignores leads with another email", () => {
    expect(
      findLeadToMerge(
        [lead("a", ago(HOUR), "someone@example.com")],
        "avery@example.com",
        NOW,
      ),
    ).toBeNull();
  });

  it("F1-AC9 ignores a lead with no inquiry, such as a manual lead", () => {
    expect(
      findLeadToMerge([lead("a", null)], "avery@example.com", NOW),
    ).toBeNull();
  });

  it("F1-AC9 picks the lead that asked most recently when several match", () => {
    expect(
      findLeadToMerge(
        [lead("older", ago(5 * HOUR)), lead("newer", ago(HOUR))],
        "avery@example.com",
        NOW,
      ),
    ).toBe("newer");
  });

  it("F1-AC9 returns null when there are no leads", () => {
    expect(findLeadToMerge([], "avery@example.com", NOW)).toBeNull();
  });

  it("F1-AC9 the merge window is 24 hours", () => {
    expect(MERGE_WINDOW_MS).toBe(24 * HOUR);
  });
});
