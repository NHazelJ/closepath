import { describe, expect, it } from "vitest";

import { buildSecurityHeaders } from "@/lib/security-headers";

/** The value of one header, or undefined. */
function header(isDev: boolean, key: string): string | undefined {
  return buildSecurityHeaders({ isDev }).find((h) => h.key === key)?.value;
}

/** The CSP as a map of directive name to its sources. */
function csp(isDev: boolean): Map<string, string[]> {
  const value = header(isDev, "Content-Security-Policy") ?? "";
  return new Map(
    value
      .split(";")
      .map((d) => d.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...sources]) => [name, sources]),
  );
}

describe("buildSecurityHeaders (A02)", () => {
  it("#12 sets a CSP that only loads from our own origin by default", () => {
    const policy = csp(false);

    expect(policy.get("default-src")).toEqual(["'self'"]);
    expect(policy.get("object-src")).toEqual(["'none'"]);
    expect(policy.get("base-uri")).toEqual(["'self'"]);
    expect(policy.get("form-action")).toEqual(["'self'"]);
  });

  it("#12 forbids framing the app (clickjacking)", () => {
    expect(csp(false).get("frame-ancestors")).toEqual(["'none'"]);
  });

  it("#12 never allows eval in production, only in development", () => {
    expect(csp(false).get("script-src")).not.toContain("'unsafe-eval'");
    expect(csp(true).get("script-src")).toContain("'unsafe-eval'");
  });

  it("#12 serves images from our origin, where next/image proxies the photos", () => {
    expect(csp(false).get("img-src")).toEqual(["'self'", "blob:", "data:"]);
  });

  it("#12 upgrades insecure requests in production only", () => {
    expect(csp(false).has("upgrade-insecure-requests")).toBe(true);
    expect(csp(true).has("upgrade-insecure-requests")).toBe(false);
  });

  it("#12 sets nosniff and a strict referrer policy", () => {
    expect(header(false, "X-Content-Type-Options")).toBe("nosniff");
    expect(header(false, "Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
  });

  it("#12 puts the CSP on one line, as an HTTP header must be", () => {
    expect(header(false, "Content-Security-Policy")).not.toMatch(/\n/);
  });
});
