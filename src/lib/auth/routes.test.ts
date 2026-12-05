import { describe, expect, it } from "vitest";

import {
  DEFAULT_AFTER_SIGN_IN,
  isProtectedPath,
  safeRedirectPath,
  signInUrlFor,
} from "@/lib/auth/routes";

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
