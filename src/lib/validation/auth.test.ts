import { describe, expect, it } from "vitest";

import {
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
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
  it("#11 accepts an email and password, trimming and lowercasing the email", () => {
    const result = signInSchema.safeParse({
      email: "  Buyer@Example.TEST ",
      password: "anything",
    });
    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      email: "buyer@example.test",
      password: "anything",
    });
  });

  it("#11 never trims the password", () => {
    const result = signInSchema.safeParse({
      email: "a@example.test",
      password: "  spaced  ",
    });
    expect(result.data?.password).toBe("  spaced  ");
  });

  it("#11 rejects a bad email and an empty password with field paths", () => {
    const result = signInSchema.safeParse({
      email: "not-an-email",
      password: "",
    });
    expect(result.success).toBe(false);
    expect(issuePaths(result)).toEqual(
      expect.arrayContaining(["email", "password"]),
    );
  });

  it("#11 rejects a password longer than the maximum", () => {
    const result = signInSchema.safeParse({
      email: "a@example.test",
      password: "x".repeat(PASSWORD_MAX_LENGTH + 1),
    });
    expect(issuePaths(result)).toContain("password");
  });

  it("#11 rejects missing fields and non-string values", () => {
    expect(signInSchema.safeParse({}).success).toBe(false);
    expect(
      signInSchema.safeParse({ email: ["a@example.test"], password: 12345678 })
        .success,
    ).toBe(false);
  });
});

describe("signUpSchema (#11)", () => {
  const valid = {
    name: "  Test Buyer ",
    email: "Buyer@Example.test",
    password: "x".repeat(PASSWORD_MIN_LENGTH),
  };

  it("#11 accepts a valid sign-up and trims the name", () => {
    const result = signUpSchema.safeParse(valid);
    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      name: "Test Buyer",
      email: "buyer@example.test",
      password: valid.password,
    });
  });

  it("#11 enforces the password length bounds", () => {
    const short = signUpSchema.safeParse({
      ...valid,
      password: "x".repeat(PASSWORD_MIN_LENGTH - 1),
    });
    const long = signUpSchema.safeParse({
      ...valid,
      password: "x".repeat(PASSWORD_MAX_LENGTH + 1),
    });
    expect(issuePaths(short)).toContain("password");
    expect(issuePaths(long)).toContain("password");
  });

  it("#11 requires a name and caps its length", () => {
    expect(
      issuePaths(signUpSchema.safeParse({ ...valid, name: "   " })),
    ).toContain("name");
    expect(
      issuePaths(
        signUpSchema.safeParse({
          ...valid,
          name: "n".repeat(NAME_MAX_LENGTH + 1),
        }),
      ),
    ).toContain("name");
  });

  it("#11 drops a role sent by the client (sign-up is always HOMEBUYER)", () => {
    const result = signUpSchema.safeParse({ ...valid, role: "BROKER" });
    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty("role");
  });
});
