import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "@/proxy";

const BASE = "http://localhost:3000";

function request(path: string, cookie?: string): NextRequest {
  return new NextRequest(new URL(path, BASE), {
    headers: cookie === undefined ? {} : { cookie },
  });
}

function redirectLocation(response: Response): string | null {
  const location = response.headers.get("location");
  return location === null ? null : location.replace(BASE, "");
}

describe("proxy (#11 optimistic redirects only)", () => {
  it("#11 sends a signed-out visitor on a protected page to sign-in, keeping the page", () => {
    const response = proxy(request("/agent/leads?status=NEW"));
    expect([307, 308]).toContain(response.status);
    expect(redirectLocation(response)).toBe(
      "/sign-in?redirectTo=%2Fagent%2Fleads%3Fstatus%3DNEW",
    );
  });

  it("#11 lets a request with a session cookie through (the DAL checks the role)", () => {
    const response = proxy(
      request("/broker", "better-auth.session_token=some-token"),
    );
    expect(redirectLocation(response)).toBeNull();
  });

  it("#11 also accepts the __Secure- cookie used over HTTPS", () => {
    const response = proxy(
      request("/saved", "__Secure-better-auth.session_token=some-token"),
    );
    expect(redirectLocation(response)).toBeNull();
  });

  it("#11 never redirects public pages", () => {
    for (const path of ["/", "/listings", "/listings/abc", "/sign-in"]) {
      expect(redirectLocation(proxy(request(path)))).toBeNull();
    }
  });
});
