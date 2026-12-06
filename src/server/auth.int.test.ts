import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import type { Role } from "@/lib/auth-rules";
import {
  assertRole,
  auth,
  ForbiddenError,
  getUserFromHeaders,
  UnauthenticatedError,
} from "@/server/auth";
import { db } from "@/server/db";
import { resetTables } from "@/server/test-utils/reset-db";

const PASSWORD = "correct-horse-battery";

/** Signs up through Better Auth (hashed password), then sets the role as the seed does. */
async function createTestUser(input: {
  name: string;
  email: string;
  password: string;
  role?: Role;
}): Promise<{ id: string }> {
  const { user } = await auth.api.signUpEmail({
    body: { name: input.name, email: input.email, password: input.password },
  });
  if (input.role !== undefined && input.role !== "HOMEBUYER") {
    await db.user.update({
      where: { id: user.id },
      data: { role: input.role },
    });
  }
  return { id: user.id };
}

/** Signs in and returns request headers carrying the session cookie. */
async function signInHeaders(
  email: string,
  password: string,
): Promise<Headers> {
  const { headers } = await auth.api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  });
  const cookie = headers
    .getSetCookie()
    .map((setCookie) => setCookie.split(";")[0])
    .join("; ");
  return new Headers({ cookie });
}

/** A real HTTP request through Better Auth's handler, so the rate limit and hooks run. */
async function callAuthEndpoint(
  path: string,
  body: unknown,
  ip?: string,
): Promise<Response> {
  const headers = new Headers({ "content-type": "application/json" });
  if (ip !== undefined) headers.set("x-forwarded-for", ip);
  return auth.handler(
    new Request(`${auth.options.baseURL}/api/auth${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
}

describe("#11 sign-in, sessions and roles (integration)", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  /** Every console.warn line, joined, to look for logged security events (A09). */
  function warnings(): string {
    return warn.mock.calls.map((call: unknown[]) => call.join(" ")).join("\n");
  }

  async function signedInUser(role: "HOMEBUYER" | "AGENT" | "BROKER") {
    const email = `${role.toLowerCase()}@example.test`;
    const { id } = await createTestUser({
      name: `Test ${role}`,
      email,
      password: PASSWORD,
      role,
    });
    const headers = await signInHeaders(email, PASSWORD);
    return { id, email, headers };
  }

  beforeEach(async () => {
    await resetTables(db, "all");
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  afterAll(async () => {
    await resetTables(db, "all");
    await db.$disconnect();
  });

  it("#11 a signed-out request has no user", async () => {
    expect(await getUserFromHeaders(new Headers())).toBeNull();
  });

  it("#11 a signed-in request resolves to the user's id, name, email and role only", async () => {
    const { id, email, headers } = await signedInUser("AGENT");

    expect(await getUserFromHeaders(headers)).toEqual({
      id,
      name: "Test AGENT",
      email,
      role: "AGENT",
    });
  });

  it("#11 a forged session cookie fails closed", async () => {
    const headers = new Headers({
      cookie: "better-auth.session_token=forged.token-value",
    });
    expect(await getUserFromHeaders(headers)).toBeNull();
  });

  it("#11 signed-out access is unauthenticated; the wrong role is forbidden and logged", async () => {
    const { headers } = await signedInUser("HOMEBUYER");
    const buyer = await getUserFromHeaders(headers);

    expect(() => assertRole(null, ["HOMEBUYER"])).toThrow(UnauthenticatedError);
    expect(() => assertRole(buyer, ["BROKER"])).toThrow(ForbiddenError);
    expect(warnings()).toContain("auth.access_denied");
    expect(assertRole(buyer, ["HOMEBUYER"]).role).toBe("HOMEBUYER");
  });

  it("#11 a homebuyer can sign up, and asking for another role still gives HOMEBUYER", async () => {
    await callAuthEndpoint("/sign-up/email", {
      name: "Test Buyer",
      email: "new-buyer@example.test",
      password: PASSWORD,
      role: "BROKER",
    });
    await callAuthEndpoint("/sign-up/email", {
      name: "Plain Buyer",
      email: "plain-buyer@example.test",
      password: PASSWORD,
    });

    const escalated = await db.user.findUnique({
      where: { email: "new-buyer@example.test" },
    });
    const plain = await db.user.findUnique({
      where: { email: "plain-buyer@example.test" },
    });
    // Better Auth may reject the extra field or ignore it: never a broker.
    expect(escalated === null || escalated.role === "HOMEBUYER").toBe(true);
    expect(plain?.role).toBe("HOMEBUYER");
  });

  it("#11 the server rejects a sign-up that fails the Zod schema, even when sent straight to /api/auth", async () => {
    const response = await callAuthEndpoint("/sign-up/email", {
      name: "   ",
      email: "blank-name@example.test",
      password: PASSWORD,
    });

    expect(response.status).toBe(400);
    expect(
      await db.user.findUnique({ where: { email: "blank-name@example.test" } }),
    ).toBeNull();
  });

  it("#11 the session cookie is httpOnly and SameSite=Lax", async () => {
    await createTestUser({
      name: "Test Buyer",
      email: "cookie@example.test",
      password: PASSWORD,
    });
    const response = await callAuthEndpoint("/sign-in/email", {
      email: "cookie@example.test",
      password: PASSWORD,
    });

    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/session_token=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
  });

  it("#11 a failed sign-in is logged without the password", async () => {
    const response = await callAuthEndpoint(
      "/sign-in/email",
      { email: "fail@example.test", password: "wrong-password-123" },
      "203.0.113.10",
    );

    expect(response.ok).toBe(false);
    expect(warnings()).toContain("auth.sign_in_failed");
    expect(warnings()).toContain("fail@example.test");
    expect(warnings()).not.toContain("wrong-password-123");
  });

  it("#11 sign-in is rate-limited per IP, with counts kept in the database", async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const response = await callAuthEndpoint(
        "/sign-in/email",
        { email: "nobody@example.test", password: "wrong-password-123" },
        "203.0.113.20",
      );
      statuses.push(response.status);
    }

    expect(statuses).toContain(429);
    expect(await db.rateLimit.count()).toBeGreaterThan(0);
  });
});
