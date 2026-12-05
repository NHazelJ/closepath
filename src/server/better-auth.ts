import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";

import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  signUpSchema,
} from "@/lib/validation/auth";
import { db } from "@/server/db";

/**
 * #11 the Better Auth instance (ADR-3). Server-internal: pages and the DAL use
 * src/server/auth.ts (getCurrentUser, requireRole). The browser signs in and up
 * through src/lib/auth-client.ts, which posts to /api/auth, the only path Better Auth
 * rate-limits.
 */

// Security event log (A09): one JSON line per event via console.warn, so events show
// up in Vercel's logs. Never log passwords, tokens or cookies.

export type SecurityEventType =
  | "auth.sign_in_failed"
  | "auth.sign_up_failed"
  | "auth.access_denied"
  | "auth.session_error";

export type SecurityEvent = {
  type: SecurityEventType;
  /** The email that was tried (sign-in/sign-up failures). */
  email?: string;
  userId?: string;
  role?: string;
  /** What was being accessed, e.g. "requireRole(BROKER)" or a path. */
  resource?: string;
  /** A short, non-secret reason, e.g. "INVALID_EMAIL_OR_PASSWORD". */
  reason?: string;
};

/**
 * Emits `console.warn(JSON.stringify({ level: "warn", at: <ISO time>, ...event }))`.
 * One call, one line.
 */
export function logSecurityEvent(event: SecurityEvent): void {
  console.warn(
    JSON.stringify({ level: "warn", at: new Date().toISOString(), ...event }),
  );
}

const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

/** Sign-in and sign-up get a strict per-IP limit (A07); counts live in the database. */
const AUTH_FORM_RATE_LIMIT = { window: 60, max: 5 };

/** Failed auth calls that are logged as security events (A09). */
const LOGGED_FAILURES: Partial<Record<string, SecurityEventType>> = {
  "/sign-in/email": "auth.sign_in_failed",
  "/sign-up/email": "auth.sign_up_failed",
};

/** The email from a request body, if it has one. Never reads any other field. */
function emailFrom(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null || !("email" in body)) {
    return undefined;
  }
  return typeof body.email === "string" ? body.email : undefined;
}

export const auth = betterAuth({
  baseURL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: PASSWORD_MIN_LENGTH,
    maxPasswordLength: PASSWORD_MAX_LENGTH,
  },
  user: {
    additionalFields: {
      // input: false, so sign-up can never choose its role (A01).
      role: { type: "string", input: false, defaultValue: "HOMEBUYER" },
    },
  },
  rateLimit: {
    // Better Auth only turns this on in production by default.
    enabled: true,
    storage: "database",
    modelName: "rateLimit",
    customRules: {
      "/sign-in/email": AUTH_FORM_RATE_LIMIT,
      "/sign-up/email": AUTH_FORM_RATE_LIMIT,
    },
  },
  advanced: {
    // The client IP for the rate limit. Clients can spoof this header unless the
    // proxy overwrites it: confirm Vercel's behavior before deploying (#12).
    ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
    // __Secure- cookies with the Secure flag in production or behind HTTPS.
    useSecureCookies:
      process.env.NODE_ENV === "production" || baseURL.startsWith("https://"),
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
  },
  hooks: {
    // Server-side Zod check of sign-up (A05), on top of Better Auth's own checks:
    // it also enforces the name rules (trimmed, 1 to NAME_MAX_LENGTH characters).
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return;
      if (!signUpSchema.safeParse(ctx.body).success) {
        throw new APIError("BAD_REQUEST", {
          message: "Invalid sign-up details.",
        });
      }
    }),
    // Runs for both auth.handler requests and auth.api calls.
    after: createAuthMiddleware(async (ctx) => {
      const type =
        ctx.path === undefined ? undefined : LOGGED_FAILURES[ctx.path];
      const returned = ctx.context.returned;
      if (type === undefined || !isAPIError(returned)) return;
      logSecurityEvent({
        type,
        email: emailFrom(ctx.body),
        reason: returned.body?.code ?? returned.status.toString(),
      });
    }),
  },
  // nextCookies must stay last, so signOutAction can clear the session cookie.
  plugins: [nextCookies()],
});
