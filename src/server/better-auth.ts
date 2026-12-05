import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { createAuthMiddleware, isAPIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";

import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@/lib/validation/auth";
import { db } from "@/server/db";
import {
  type SecurityEventType,
  logSecurityEvent,
} from "@/server/security-log";

/**
 * #11 the Better Auth instance (ADR-3). Backend-internal: pages and actions use
 * src/server/auth.ts (getCurrentUser, requireRole) and src/server/actions/auth.ts.
 */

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
    // Vercel sets x-forwarded-for to the client's address.
    ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
    // __Secure- cookies with the Secure flag in production or behind HTTPS.
    useSecureCookies:
      process.env.NODE_ENV === "production" || baseURL.startsWith("https://"),
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
  },
  hooks: {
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
  // nextCookies must stay last, so Server Actions can set the session cookie.
  plugins: [nextCookies()],
});
