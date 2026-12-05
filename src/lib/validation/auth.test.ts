import { describe, expect, it } from "vitest";

import {
  PASSWORD_MIN_LENGTH,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/auth";

function issuePaths(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[] }[] };
}) {
  return (result.error?.issues ?? []).map((issue) => issue.path.join("."));
}

describe("signInSchema (#11)", () => {
  it("#11 normalizes the email and keeps the password as typed", () => {
    const result = signInSchema.safeParse({
      email: "  Buyer@Example.TEST ",
      password: " secret ",
    });
    expect(result.data).toEqual({
      email: "buyer@example.test",
      password: " secret ",
    });
  });

  it("#11 reports a bad email and an empty password by field", () => {
    const result = signInSchema.safeParse({
      email: "not-an-email",
      password: "",
    });
    expect(issuePaths(result)).toEqual(
      expect.arrayContaining(["email", "password"]),
    );
  });
});

describe("signUpSchema (#11)", () => {
  const valid = {
    name: "Test Buyer",
    email: "buyer@example.test",
    password: "x".repeat(PASSWORD_MIN_LENGTH),
  };

  it("#11 requires a name and a long enough password", () => {
    const result = signUpSchema.safeParse({
      ...valid,
      name: "   ",
      password: "x".repeat(PASSWORD_MIN_LENGTH - 1),
    });
    expect(issuePaths(result)).toEqual(
      expect.arrayContaining(["name", "password"]),
    );
  });

  it("#11 drops a role sent by the client (sign-up is always HOMEBUYER)", () => {
    const result = signUpSchema.safeParse({ ...valid, role: "BROKER" });
    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty("role");
  });
});
