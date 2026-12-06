import { describe, expect, it } from "vitest";

import {
  addNoteSchema,
  changeStatusSchema,
  logCallSchema,
  parseLeadSearchParams,
} from "@/lib/validation/leads";

const LEAD_ID = "clead0000000000000000001";

describe("parseLeadSearchParams", () => {
  it("F2-AC2 reads a valid status and search", () => {
    expect(
      parseLeadSearchParams({ status: "CONTACTED", q: "  rosa  " }),
    ).toEqual({ search: { status: "CONTACTED", q: "rosa" }, warnings: [] });
  });

  it("F2-AC2 treats missing and blank values as no filter", () => {
    expect(parseLeadSearchParams({})).toEqual({ search: {}, warnings: [] });
    expect(parseLeadSearchParams({ status: "", q: "   " })).toEqual({
      search: {},
      warnings: [],
    });
  });

  it("F2-AC2 ignores an unknown status and says why", () => {
    const { search, warnings } = parseLeadSearchParams({
      status: "ARCHIVED",
      q: "rosa",
    });

    expect(search).toEqual({ q: "rosa" });
    expect(warnings).toEqual(["Unknown status, so it was ignored."]);
  });

  it("F2-AC2 ignores a search longer than 100 characters and says why", () => {
    const { search, warnings } = parseLeadSearchParams({ q: "x".repeat(101) });

    expect(search).toEqual({});
    expect(warnings).toEqual(["Search was too long, so it was ignored."]);
  });

  it("F2-AC2 ignores repeated params instead of crashing", () => {
    const { search, warnings } = parseLeadSearchParams({
      status: ["NEW", "LOST"],
      q: ["a", "b"],
    });

    expect(search).toEqual({});
    expect(warnings).toHaveLength(2);
  });
});

describe("addNoteSchema", () => {
  it("F2-AC4 accepts a note and trims it", () => {
    expect(
      addNoteSchema.parse({ leadId: LEAD_ID, body: "  Prefers mornings. " }),
    ).toEqual({ leadId: LEAD_ID, body: "Prefers mornings." });
  });

  it("F2-AC4 rejects an empty note with a message for the form", () => {
    const result = addNoteSchema.safeParse({ leadId: LEAD_ID, body: "   " });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Write a note first.");
  });

  it("F2-AC4 rejects a note over 2,000 characters", () => {
    expect(
      addNoteSchema.safeParse({ leadId: LEAD_ID, body: "x".repeat(2_000) })
        .success,
    ).toBe(true);
    const result = addNoteSchema.safeParse({
      leadId: LEAD_ID,
      body: "x".repeat(2_001),
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      "Notes can be at most 2,000 characters.",
    );
  });

  it("F2-AC4 rejects a missing lead id", () => {
    expect(addNoteSchema.safeParse({ body: "Hi" }).success).toBe(false);
    expect(addNoteSchema.safeParse({ leadId: "", body: "Hi" }).success).toBe(
      false,
    );
  });
});

describe("logCallSchema", () => {
  it("F2-AC4 accepts a call with a note", () => {
    expect(
      logCallSchema.parse({ leadId: LEAD_ID, body: " Left a voicemail. " }),
    ).toEqual({ leadId: LEAD_ID, body: "Left a voicemail." });
  });

  it("F2-AC4 accepts a call without a note", () => {
    expect(logCallSchema.parse({ leadId: LEAD_ID })).toEqual({
      leadId: LEAD_ID,
    });
    expect(logCallSchema.parse({ leadId: LEAD_ID, body: "  " })).toEqual({
      leadId: LEAD_ID,
    });
  });

  it("F2-AC4 rejects a call note over 2,000 characters", () => {
    expect(
      logCallSchema.safeParse({ leadId: LEAD_ID, body: "x".repeat(2_001) })
        .success,
    ).toBe(false);
  });
});

describe("changeStatusSchema", () => {
  it.each(["NEW", "CONTACTED", "SHOWING", "UNDER_CONTRACT", "CLOSED", "LOST"])(
    "F2-AC4 accepts the status %s",
    (status) => {
      expect(changeStatusSchema.parse({ leadId: LEAD_ID, status })).toEqual({
        leadId: LEAD_ID,
        status,
      });
    },
  );

  it("F2-AC4 rejects an unknown status with a message for the form", () => {
    const result = changeStatusSchema.safeParse({
      leadId: LEAD_ID,
      status: "ARCHIVED",
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Choose a status.");
  });
});
