import { describe, expect, it } from "vitest";

import {
  DEFAULT_AFTER_SIGN_IN,
  isProtectedPath,
  safeRedirectPath,
  signInUrlFor,
} from "@/lib/auth/routes";

describe("isProtectedPath (#11 proxy redirects)", () => {
  it.each(["/saved", "/showings", "/agent", "/agent/leads", "/broker/routing"])(
    "#11 %s needs a signed-in user",
    (path) => {
      expect(isProtectedPath(path)).toBe(true);
    },
  );

  it.each(["/", "/listings", "/listings/abc", "/sign-in", "/sign-up"])(
    "#11 %s is public",
    (path) => {
      expect(isProtectedPath(path)).toBe(false);
    },
  );

  it("#11 matches whole path segments only", () => {
    expect(isProtectedPath("/agents")).toBe(false);
    expect(isProtectedPath("/brokerage")).toBe(false);
    expect(isProtectedPath("/saved-searches")).toBe(false);
  });

  it("#11 a trailing slash is still protected", () => {
    expect(isProtectedPath("/agent/")).toBe(true);
  });
});

describe("safeRedirectPath (#11 no open redirects)", () => {
  it("#11 keeps a same-site path with its query", () => {
    expect(safeRedirectPath("/listings/abc")).toBe("/listings/abc");
    expect(safeRedirectPath("/agent/leads?status=NEW")).toBe(
      "/agent/leads?status=NEW",
    );
  });

  it.each([
    "https://evil.example/phish",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "agent/leads",
    "",
  ])("#11 rejects %j", (raw) => {
    expect(safeRedirectPath(raw)).toBe(DEFAULT_AFTER_SIGN_IN);
  });

  it("#11 rejects non-strings", () => {
    expect(safeRedirectPath(undefined)).toBe(DEFAULT_AFTER_SIGN_IN);
    expect(safeRedirectPath(null)).toBe(DEFAULT_AFTER_SIGN_IN);
    expect(safeRedirectPath(["/agent"])).toBe(DEFAULT_AFTER_SIGN_IN);
  });

  it("#11 never sends people back to the sign-in or sign-up page", () => {
    expect(safeRedirectPath("/sign-in")).toBe(DEFAULT_AFTER_SIGN_IN);
    expect(safeRedirectPath("/sign-up?redirectTo=%2Fsaved")).toBe(
      DEFAULT_AFTER_SIGN_IN,
    );
  });
});

describe("signInUrlFor (#11)", () => {
  it("#11 encodes the page to return to", () => {
    expect(signInUrlFor("/agent/leads?status=NEW")).toBe(
      "/sign-in?redirectTo=%2Fagent%2Fleads%3Fstatus%3DNEW",
    );
  });

  it("#11 drops an unsafe return path", () => {
    expect(signInUrlFor("//evil.example")).toBe("/sign-in");
  });
});
