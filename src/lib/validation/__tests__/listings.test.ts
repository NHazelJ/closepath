import { describe, expect, it } from "vitest";

import { listingIdSchema, setSavedSchema } from "@/lib/validation/listings";

describe("listingIdSchema", () => {
  it("F1-AC7 accepts an id of up to 64 characters", () => {
    expect(listingIdSchema.parse("c".repeat(64))).toBe("c".repeat(64));
  });

  it("F1-AC7 rejects an empty id or one longer than 64 characters", () => {
    expect(listingIdSchema.safeParse("").success).toBe(false);
    expect(listingIdSchema.safeParse("c".repeat(65)).success).toBe(false);
  });
});

describe("setSavedSchema", () => {
  it("F1-AC7 turns save=true/false into a boolean", () => {
    expect(setSavedSchema.parse({ listingId: "l1", save: "true" })).toEqual({
      listingId: "l1",
      save: true,
    });
    expect(setSavedSchema.parse({ listingId: "l1", save: "false" }).save).toBe(
      false,
    );
  });

  it("F1-AC7 rejects any other save value", () => {
    expect(
      setSavedSchema.safeParse({ listingId: "l1", save: "yes" }).success,
    ).toBe(false);
  });
});
