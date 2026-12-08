import { describe, expect, it } from "vitest";

import { formatDateTime } from "@/lib/utils/format-date-time";

describe("formatDateTime", () => {
  it("F2-AC3 shows times in Los Angeles standard time in winter", () => {
    // 18:00 UTC is 10:00 PST.
    expect(formatDateTime(new Date("2026-12-03T18:00:00Z"))).toMatch(
      /^Dec 3, 2026, 10:00\sAM$/,
    );
  });

  it("F2-AC3 shows times in Los Angeles daylight time in summer", () => {
    // 16:30 UTC is 9:30 PDT.
    expect(formatDateTime(new Date("2026-07-01T16:30:00Z"))).toMatch(
      /^Jul 1, 2026, 9:30\sAM$/,
    );
  });

  it("F2-AC3 uses the Los Angeles date, not the UTC date, near midnight", () => {
    // 03:00 UTC on Dec 4 is still 7:00 PM on Dec 3 in Los Angeles.
    expect(formatDateTime(new Date("2026-12-04T03:00:00Z"))).toMatch(
      /^Dec 3, 2026, 7:00\sPM$/,
    );
  });
});
