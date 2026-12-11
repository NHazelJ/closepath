import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { cache } from "react";
import { z } from "zod";

import {
  decideAccess,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type Role,
  ROLES,
  signUpSchema,
} from "@/lib/auth-rules";
import { db } from "@/server/db";

/**
 * #11 auth: the Better Auth instance (ADR-3) and the DAL helpers every page and action
 * uses to get the signed-in user (ADR-4). Cookies use Better Auth's defaults: httpOnly,
 * SameSite=Lax, and Secure over HTTPS or in production.
 */

// ---------------------------------------------------------------------------
// Security log (A09): one JSON line per event. Never log passwords or tokens.
// ---------------------------------------------------------------------------

type SecurityEvent = {
  type:
    | "auth.sign_in_failed"
    | "auth.sign_up_failed"
    | "auth.access_denied"
    | "auth.session_error"
    | "form.rate_limited";
  email?: string;
  /** The client IP, for form rate-limit refusals (#14 A09). */
  ip?: string;
  userId?: string;
  role?: string;
  resource?: string;
  reason?: string;
};

export function logSecurityEvent(event: SecurityEvent): void {
  console.warn(
    JSON.stringify({ level: "warn", at: new Date().toISOString(), ...event }),
  );
}

const LOGGED_FAILURES: Record<string, SecurityEvent["type"]> = {
  "/sign-in/email": "auth.sign_in_failed",
  "/sign-up/email": "auth.sign_up_failed",
};

const emailOnly = z.object({ email: z.string() });

// ---------------------------------------------------------------------------
// Better Auth
// ---------------------------------------------------------------------------

/** Sign-in and sign-up: 5 tries per minute per IP (A07). */
const AUTH_FORM_RATE_LIMIT = { window: 60, max: 5 };

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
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
    // On in every environment (Better Auth's default is production only), and in the
    // database, since memory storage doesn't hold across serverless instances.
    // It applies to requests to /api/auth, not to server-side auth.api calls.
    enabled: true,
    storage: "database",
    customRules: {
      "/sign-in/email": AUTH_FORM_RATE_LIMIT,
      "/sign-up/email": AUTH_FORM_RATE_LIMIT,
    },
  },
  hooks: {
    // Zod-validate sign-up on the server too (A05), including the name rules.
    before: createAuthMiddleware(async (ctx) => {
      if (
        ctx.path === "/sign-up/email" &&
        !signUpSchema.safeParse(ctx.body).success
      ) {
        throw new APIError("BAD_REQUEST", {
          message: "Invalid sign-up details.",
        });
      }
    }),
    // Log failed sign-ins and sign-ups with the email and error code only.
    after: createAuthMiddleware(async (ctx) => {
      const type = LOGGED_FAILURES[ctx.path ?? ""];
      const returned = ctx.context.returned;
      if (type === undefined || !isAPIError(returned)) return;
      logSecurityEvent({
        type,
        email: emailOnly.safeParse(ctx.body).data?.email,
        reason: returned.body?.code ?? String(returned.status),
      });
    }),
  },
  // Last, so the sign-out Server Action can clear the session cookie.
  plugins: [nextCookies()],
});

// ---------------------------------------------------------------------------
// DAL helpers
// ---------------------------------------------------------------------------

/** Only the fields the UI needs. */
export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export class UnauthenticatedError extends Error {
  name = "UnauthenticatedError";
}

export class ForbiddenError extends Error {
  name = "ForbiddenError";
}

function isRole(value: unknown): value is Role {
  return ROLES.some((role) => role === value);
}

/** The user for a request's session cookie, or null. Fails closed: never throws. */
export async function getUserFromHeaders(
  requestHeaders: Headers,
): Promise<CurrentUser | null> {
  try {
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (session === null) return null;
    const { id, name, email, role } = session.user;
    if (!isRole(role)) {
      logSecurityEvent({
        type: "auth.session_error",
        userId: id,
        reason: "UNKNOWN_ROLE",
      });
      return null;
    }
    return { id, name, email, role };
  } catch (error) {
    logSecurityEvent({
      type: "auth.session_error",
      reason: error instanceof Error ? error.name : "UNKNOWN",
    });
    return null;
  }
}

/** The signed-in user for this request, read once per request. */
export const getCurrentUser = cache(async () =>
  getUserFromHeaders(await headers()),
);

/** Returns `user` if its role is allowed; otherwise logs the denial and throws. */
export function assertRole(
  user: CurrentUser | null,
  allowed: readonly Role[],
): CurrentUser {
  const decision = decideAccess(user, allowed);
  if (decision === "allow" && user !== null) return user;
  logSecurityEvent({
    type: "auth.access_denied",
    userId: user?.id,
    role: user?.role,
    resource: `requireRole(${allowed.join(",")})`,
    reason: decision,
  });
  throw decision === "unauthenticated"
    ? new UnauthenticatedError("Sign in required.")
    : new ForbiddenError("You do not have access to this page.");
}

/** Use at the top of DAL functions and Server Actions. */
export async function requireRole(...allowed: Role[]): Promise<CurrentUser> {
  return assertRole(await getCurrentUser(), allowed);
}

/**
 * For DAL writes that return a refusal instead of throwing: requireRole's errors as
 * "UNAUTHENTICATED" or "FORBIDDEN". Any other error is rethrown, so it fails closed.
 */
export function authRefusal(error: unknown): "UNAUTHENTICATED" | "FORBIDDEN" {
  if (error instanceof UnauthenticatedError) return "UNAUTHENTICATED";
  if (error instanceof ForbiddenError) return "FORBIDDEN";
  throw error;
}

export type RoleCheck =
  | { ok: true; user: CurrentUser }
  | { ok: false; reason: "UNAUTHENTICATED" | "FORBIDDEN" };

/** requireRole for DAL writes that return a refusal instead of throwing. */
export async function checkRole(...allowed: Role[]): Promise<RoleCheck> {
  try {
    return { ok: true, user: await requireRole(...allowed) };
  } catch (error) {
    return { ok: false, reason: authRefusal(error) };
  }
}
