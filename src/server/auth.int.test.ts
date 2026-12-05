import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  assertRole,
  ForbiddenError,
  getUserFromHeaders,
  UnauthenticatedError,
} from "@/server/auth";
import { db } from "@/server/db";
import {
  callAuthEndpoint,
  createTestUser,
  signInHeaders,
} from "@/server/test-utils/auth";
import { resetTables } from "@/server/test-utils/reset-db";

const PASSWORD = "correct-horse-battery";

/** Every console.warn line, joined, so tests can look for logged security events. */
function warnings(spy: ReturnType<typeof vi.spyOn>): string {
  return spy.mock.calls.map((call: unknown[]) => call.join(" ")).join("\n");
}

describe("#11 sign-in, sessions and roles (integration)", () => {
  let warn: ReturnType<typeof vi.spyOn>;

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

  describe("getUserFromHeaders", () => {
    it("#11 a signed-out request has no user", async () => {
      expect(await getUserFromHeaders(new Headers())).toBeNull();
    });

    it("#11 a signed-in request resolves to the user's id, name, email and role only", async () => {
      const { id } = await createTestUser({
        name: "Test Agent",
        email: "agent@example.test",
        password: PASSWORD,
        role: "AGENT",
      });
      const headers = await signInHeaders("agent@example.test", PASSWORD);

      expect(await getUserFromHeaders(headers)).toEqual({
        id,
        name: "Test Agent",
        email: "agent@example.test",
        role: "AGENT",
      });
    });

    it("#11 a forged session cookie fails closed", async () => {
      const headers = new Headers({
        cookie: "better-auth.session_token=forged.token-value",
      });
      expect(await getUserFromHeaders(headers)).toBeNull();
    });

    it("#11 an expired session fails closed", async () => {
      await createTestUser({
        name: "Test Buyer",
        email: "buyer@example.test",
        password: PASSWORD,
      });
      const headers = await signInHeaders("buyer@example.test", PASSWORD);
      await db.session.updateMany({
        data: { expiresAt: new Date("2000-01-01T00:00:00Z") },
      });

      expect(await getUserFromHeaders(headers)).toBeNull();
    });
  });

  describe("assertRole", () => {
    it("#11 signed-out access is unauthenticated", () => {
      expect(() => assertRole(null, ["HOMEBUYER"])).toThrow(
        UnauthenticatedError,
      );
    });

    it("#11 the wrong role is forbidden, and the denial is logged", async () => {
      await createTestUser({
        name: "Test Buyer",
        email: "buyer@example.test",
        password: PASSWORD,
      });
      const user = await getUserFromHeaders(
        await signInHeaders("buyer@example.test", PASSWORD),
      );

      expect(() => assertRole(user, ["BROKER"])).toThrow(ForbiddenError);
      expect(warnings(warn)).toContain("auth.access_denied");
    });

    it("#11 the right role gets the user back", async () => {
      const { id } = await createTestUser({
        name: "Test Broker",
        email: "broker@example.test",
        password: PASSWORD,
        role: "BROKER",
      });
      const user = await getUserFromHeaders(
        await signInHeaders("broker@example.test", PASSWORD),
      );

      expect(assertRole(user, ["BROKER"]).id).toBe(id);
    });
  });

  describe("Better Auth wiring", () => {
    it("#11 sign-up always creates a HOMEBUYER, even if the request asks for another role", async () => {
      const response = await callAuthEndpoint("/sign-up/email", {
        name: "Test Buyer",
        email: "new-buyer@example.test",
        password: PASSWORD,
        role: "BROKER",
      });

      expect(response.status).toBeLessThan(500);
      const user = await db.user.findUnique({
        where: { email: "new-buyer@example.test" },
      });
      // Either Better Auth rejects the extra field, or it ignores it: never a broker.
      expect(user === null || user.role === "HOMEBUYER").toBe(true);
    });

    it("#11 a homebuyer can sign up and the password is stored hashed", async () => {
      const response = await callAuthEndpoint("/sign-up/email", {
        name: "Test Buyer",
        email: "hashed@example.test",
        password: PASSWORD,
      });

      expect(response.ok).toBe(true);
      const account = await db.account.findFirst({
        where: { user: { email: "hashed@example.test" } },
      });
      expect(account?.password).toBeTruthy();
      expect(account?.password).not.toContain(PASSWORD);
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
      await createTestUser({
        name: "Test Buyer",
        email: "fail@example.test",
        password: PASSWORD,
      });
      const response = await callAuthEndpoint(
        "/sign-in/email",
        { email: "fail@example.test", password: "wrong-password-123" },
        "203.0.113.10",
      );

      expect(response.ok).toBe(false);
      const logged = warnings(warn);
      expect(logged).toContain("auth.sign_in_failed");
      expect(logged).toContain("fail@example.test");
      expect(logged).not.toContain("wrong-password-123");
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
});
