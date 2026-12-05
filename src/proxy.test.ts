import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "@/proxy";

const BASE = "http://localhost:3000";

function locationFor(path: string, cookie?: string): string | null {
  const request = new NextRequest(new URL(path, BASE), {
    headers: cookie === undefined ? {} : { cookie },
  });
  return proxy(request).headers.get("location")?.replace(BASE, "") ?? null;
}

describe("proxy (#11 optimistic redirects only)", () => {
  it("#11 sends a signed-out visitor on a protected page to sign-in, keeping the page", () => {
    expect(locationFor("/agent/leads?status=NEW")).toBe(
      "/sign-in?redirectTo=%2Fagent%2Fleads%3Fstatus%3DNEW",
    );
  });

  it("#11 lets a request with a session cookie through (the DAL checks the role)", () => {
    expect(
      locationFor("/broker", "better-auth.session_token=some-token"),
    ).toBeNull();
  });

  it("#11 never redirects public pages", () => {
    expect(locationFor("/listings")).toBeNull();
  });
});
