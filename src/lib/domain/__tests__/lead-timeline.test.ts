import { describe, expect, it } from "vitest";

import {
  ACTIVITY_TYPES,
  activityLabel,
  parseStatusChange,
  sortTimeline,
  statusChangeBody,
} from "@/lib/domain/lead-timeline";

const at = (iso: string) => new Date(iso);

describe("sortTimeline", () => {
  it("F2-AC3 puts the newest entry first", () => {
    const sorted = sortTimeline([
      { id: "a", createdAt: at("2026-11-01T10:00:00Z") },
      { id: "b", createdAt: at("2026-11-03T10:00:00Z") },
      { id: "c", createdAt: at("2026-11-02T10:00:00Z") },
    ]);

    expect(sorted.map((entry) => entry.id)).toEqual(["b", "c", "a"]);
  });

  it("F2-AC3 orders entries at the same time by id, so the order never changes", () => {
    const same = at("2026-11-01T10:00:00Z");
    const sorted = sortTimeline([
      { id: "m", createdAt: same },
      { id: "z", createdAt: same },
      { id: "a", createdAt: same },
    ]);

    expect(sorted.map((entry) => entry.id)).toEqual(["z", "m", "a"]);
  });

  it("F2-AC3 returns a new array and never changes the input", () => {
    const input = [
      { id: "a", createdAt: at("2026-11-01T10:00:00Z") },
      { id: "b", createdAt: at("2026-11-02T10:00:00Z") },
    ];
    const result = sortTimeline(input);

    expect(result).not.toBe(input);
    expect(input.map((entry) => entry.id)).toEqual(["a", "b"]);
    expect(sortTimeline([])).toEqual([]);
  });
});

describe("activityLabel", () => {
  it.each([
    ["INQUIRY", "Inquiry"],
    ["SAVED_HOME", "Saved a home"],
    ["NOTE", "Note"],
    ["CALL", "Call logged"],
    ["EMAIL_SENT", "Email sent"],
    ["SHOWING_REQUESTED", "Showing requested"],
    ["SHOWING_CONFIRMED", "Showing confirmed"],
    ["SHOWING_DECLINED", "Showing declined"],
    ["SHOWING_CANCELLED", "Showing cancelled"],
    ["STATUS_CHANGE", "Status changed"],
    ["REASSIGNMENT", "Reassigned"],
  ] as const)("F2-AC3 labels %s as %s", (type, label) => {
    expect(activityLabel(type)).toBe(label);
  });

  it("F2-AC3 covers every timeline entry type", () => {
    expect([...ACTIVITY_TYPES].sort()).toEqual(
      [
        "CALL",
        "EMAIL_SENT",
        "INQUIRY",
        "NOTE",
        "REASSIGNMENT",
        "SAVED_HOME",
        "SHOWING_CANCELLED",
        "SHOWING_CONFIRMED",
        "SHOWING_DECLINED",
        "SHOWING_REQUESTED",
        "STATUS_CHANGE",
      ].sort(),
    );
  });
});

describe("status change entries", () => {
  it("F2-AC4 records a status change as OLD → NEW", () => {
    expect(statusChangeBody("NEW", "UNDER_CONTRACT")).toBe(
      "NEW → UNDER_CONTRACT",
    );
  });

  it("F2-AC3 reads back the statuses a status change recorded", () => {
    expect(parseStatusChange(statusChangeBody("CONTACTED", "LOST"))).toEqual({
      from: "CONTACTED",
      to: "LOST",
    });
  });

  it.each(["", "NEW", "NEW → FOO", "NEW → LOST → CLOSED", "new → lost"])(
    "F2-AC3 returns null for a body that is not a status change: %j",
    (body) => {
      expect(parseStatusChange(body)).toBeNull();
    },
  );
});
