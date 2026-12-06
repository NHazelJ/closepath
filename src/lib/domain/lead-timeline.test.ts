import { describe, expect, it } from "vitest";

import {
  ACTIVITY_TYPES,
  activityLabel,
  sortTimeline,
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
