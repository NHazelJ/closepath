import { describe, expect, it } from "vitest";

import {
  addNoteSchema,
  changeStatusSchema,
  logCallSchema,
  parseLeadSearchParams,
  requestInfoSchema,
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

  it("F2-AC2 uses the first value when a param is repeated, like the listing search", () => {
    const { search, warnings } = parseLeadSearchParams({
      status: ["NEW", "LOST"],
      q: [" a ", "b"],
    });

    expect(search).toEqual({ status: "NEW", q: "a" });
    expect(warnings).toEqual([]);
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

// F1-AC8 and F1-AC10: the listing page's "Request info" form.

const REQUEST_INFO = {
  listingId: "clisting00000000000000001",
  name: "Avery Example",
  email: "avery@example.com",
  phone: "(555) 010-0199",
  message: "Is the garage heated?",
};

const fieldErrors = (input: unknown) => {
  const result = requestInfoSchema.safeParse(input);
  return result.success ? {} : result.error.flatten().fieldErrors;
};

describe("requestInfoSchema", () => {
  it("F1-AC8 accepts name, email, phone and message for a listing", () => {
    expect(requestInfoSchema.parse(REQUEST_INFO)).toEqual(REQUEST_INFO);
  });

  it("F1-AC8 treats a missing or blank phone as no phone", () => {
    const withoutPhone = { ...REQUEST_INFO, phone: undefined };

    expect(requestInfoSchema.parse(withoutPhone).phone).toBeUndefined();
    expect(
      requestInfoSchema.parse({ ...REQUEST_INFO, phone: "   " }).phone,
    ).toBeUndefined();
  });

  it("F1-AC8 trims the fields and lowercases the email", () => {
    const parsed = requestInfoSchema.parse({
      ...REQUEST_INFO,
      name: "  Avery Example  ",
      email: "  Avery@Example.COM ",
      message: "  Is the garage heated?  ",
    });

    expect(parsed.name).toBe("Avery Example");
    expect(parsed.email).toBe("avery@example.com");
    expect(parsed.message).toBe("Is the garage heated?");
  });

  it("F1-AC10 rejects a blank name, a bad email and a blank message, per field", () => {
    const errors = fieldErrors({
      ...REQUEST_INFO,
      name: "  ",
      email: "not-an-email",
      message: "",
    });

    expect(errors.name).toEqual(["Enter your name."]);
    expect(errors.email).toEqual(["Enter a valid email address."]);
    expect(errors.message).toEqual(["Write a message."]);
  });

  it("F1-AC10 rejects a name with a line break or control character, since it goes into email subjects (#18 security review #3)", () => {
    for (const name of [
      "Avery\nExample",
      "Avery\r\nBcc: x@example.com",
      "Avery\u0007",
    ]) {
      expect(fieldErrors({ ...REQUEST_INFO, name }).name).toEqual([
        "Enter your name on one line, without special characters.",
      ]);
    }
  });

  it("F1-AC10 rejects fields that are too long", () => {
    const errors = fieldErrors({
      ...REQUEST_INFO,
      name: "x".repeat(101),
      phone: "1".repeat(31),
      message: "x".repeat(2_001),
    });

    expect(errors.name).toEqual(["Use at most 100 characters."]);
    expect(errors.phone).toEqual(["Enter a valid phone number."]);
    expect(errors.message).toEqual(["Use at most 2,000 characters."]);
  });

  it("F1-AC10 rejects a phone with letters or markup", () => {
    expect(fieldErrors({ ...REQUEST_INFO, phone: "call me" }).phone).toEqual([
      "Enter a valid phone number.",
    ]);
    expect(fieldErrors({ ...REQUEST_INFO, phone: "<b>555</b>" }).phone).toEqual(
      ["Enter a valid phone number."],
    );
  });

  it("F1-AC10 keeps HTML in the message as plain text, unchanged", () => {
    const message = '<script>alert("x")</script>';

    expect(requestInfoSchema.parse({ ...REQUEST_INFO, message }).message).toBe(
      message,
    );
  });

  it("F1-AC10 rejects a missing listing and non-string values", () => {
    const errors = fieldErrors({
      ...REQUEST_INFO,
      listingId: undefined,
      name: 42,
      email: ["a@example.com"],
    });

    expect(errors.listingId).toEqual(["Missing listing."]);
    expect(errors.name).toEqual(["Enter your name."]);
    expect(errors.email).toBeDefined();
  });

  it("F1-AC10 drops unknown fields such as agentId or source", () => {
    const parsed = requestInfoSchema.parse({
      ...REQUEST_INFO,
      agentId: "someone-else",
      source: "MANUAL",
    });

    expect(parsed).not.toHaveProperty("agentId");
    expect(parsed).not.toHaveProperty("source");
  });
});
