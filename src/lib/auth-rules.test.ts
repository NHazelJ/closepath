import { describe, expect, it } from "vitest";

import {
  decideAccess,
  DEFAULT_AFTER_SIGN_IN,
  isProtectedPath,
  PASSWORD_MIN_LENGTH,
  type Role,
  safeRedirectPath,
  signInSchema,
  signInUrlFor,
  signUpSchema,
} from "@/lib/auth-rules";

describe("decideAccess (#11 roles, fails closed)", () => {
  it("#11 a signed-out request is unauthenticated", () => {
    expect(decideAccess(null, ["HOMEBUYER", "AGENT", "BROKER"])).toBe(
      "unauthenticated",
    );
  });

  it("#11 an allowed role gets in and any other role is forbidden", () => {
    expect(decideAccess({ role: "AGENT" }, ["AGENT", "BROKER"])).toBe("allow");
    expect(decideAccess({ role: "HOMEBUYER" }, ["AGENT", "BROKER"])).toBe(
      "forbidden",
    );
  });

  it("#11 an empty allow list or an unknown role fails closed", () => {
    expect(decideAccess({ role: "AGENT" }, [])).toBe("forbidden");
    const forged = { role: "ADMIN" as Role };
    expect(decideAccess(forged, ["HOMEBUYER", "AGENT", "BROKER"])).toBe(
      "forbidden",
    );
  });
});

describe("isProtectedPath (#11 proxy redirects)", () => {
  it("#11 role pages need a signed-in user; public pages and look-alikes don't", () => {
    for (const path of ["/saved", "/showings", "/agent/leads", "/broker"]) {
      expect(isProtectedPath(path)).toBe(true);
    }
    for (const path of ["/", "/listings/abc", "/sign-in", "/agents"]) {
      expect(isProtectedPath(path)).toBe(false);
    }
  });
});

describe("safeRedirectPath (#11 no open redirects)", () => {
  it("#11 keeps a same-site path with its query", () => {
    expect(safeRedirectPath("/agent/leads?status=NEW")).toBe(
      "/agent/leads?status=NEW",
    );
  });

  it.each([
    "https://evil.example/phish",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "/sign-in",
    undefined,
  ])("#11 rejects %j", (raw) => {
    expect(safeRedirectPath(raw)).toBe(DEFAULT_AFTER_SIGN_IN);
  });
});

describe("signInUrlFor (#11)", () => {
  it("#11 encodes the page to return to", () => {
    expect(signInUrlFor("/agent/leads?status=NEW")).toBe(
      "/sign-in?redirectTo=%2Fagent%2Fleads%3Fstatus%3DNEW",
    );
  });
});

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
