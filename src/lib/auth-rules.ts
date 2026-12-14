/**
 * #11 auth rules shared by the proxy, pages, forms and server. Pure: no database,
 * no request, so it is unit-tested directly and safe to import in client components.
 */
import { z } from "zod";

// ---------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------

/** Mirrors the Prisma `Role` enum without importing Prisma. */
export const ROLES = ["HOMEBUYER", "AGENT", "BROKER"] as const;
export type Role = (typeof ROLES)[number];

/** No user → "unauthenticated"; an allowed, known role → "allow"; anything else → "forbidden". */
export function decideAccess(
  user: { role: Role } | null,
  allowed: readonly Role[],
): "allow" | "unauthenticated" | "forbidden" {
  if (user === null) return "unauthenticated";
  return ROLES.includes(user.role) && allowed.includes(user.role)
    ? "allow"
    : "forbidden";
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

export const SIGN_IN_PATH = "/sign-in";
export const SIGN_UP_PATH = "/sign-up";
export const DEFAULT_AFTER_SIGN_IN = "/";
export const REDIRECT_PARAM = "redirectTo";

/** Pages that need a signed-in user. "/agent" covers "/agent/leads", not "/agents". */
const PROTECTED_PATH_PREFIXES = ["/saved", "/showings", "/agent", "/broker"];

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * `raw` if it is a same-site path ("/..."), else "/". Blocks open redirects (A01):
 * absolute URLs, "//host", "/\host", other schemes, non-strings, and the auth pages.
 */
export function safeRedirectPath(raw: unknown): string {
  if (typeof raw !== "string") return DEFAULT_AFTER_SIGN_IN;
  // One leading slash, not followed by another slash or a backslash; no control chars.
  if (!/^\/(?![/\\])/.test(raw) || /[\u0000-\u001f\u007f]/.test(raw)) {
    return DEFAULT_AFTER_SIGN_IN;
  }
  const { pathname } = new URL(raw, "http://closepath.invalid");
  if (pathname === SIGN_IN_PATH || pathname === SIGN_UP_PATH) {
    return DEFAULT_AFTER_SIGN_IN;
  }
  return raw;
}

/** The sign-in URL that returns to `returnTo` afterward. */
export function signInUrlFor(returnTo: string): string {
  const safe = safeRedirectPath(returnTo);
  if (safe === DEFAULT_AFTER_SIGN_IN) return SIGN_IN_PATH;
  return `${SIGN_IN_PATH}?${new URLSearchParams({ [REDIRECT_PARAM]: safe })}`;
}

// ---------------------------------------------------------------------------
// Form validation (run in the form, and again on the server for sign-up)
// ---------------------------------------------------------------------------

/** Better Auth's defaults, set explicitly in src/server/auth.ts too. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MAX_LENGTH = 100;

/** Shared by sign-in, sign-up and the "Request info" form (F1-AC8). */
export const emailSchema = z
  .string({ error: "Enter your email." })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address." }));

/** A person's name: shared by sign-up and the "Request info" form (F1-AC8). */
export const nameSchema = z
  .string({ error: "Enter your name." })
  .trim()
  .min(1, { error: "Enter your name." })
  .max(NAME_MAX_LENGTH, {
    error: `Use at most ${NAME_MAX_LENGTH} characters.`,
  })
  // One line, no control characters: names go into email subjects (#18 review #3).
  .regex(/^[^\p{Cc}\p{Zl}\p{Zp}]*$/u, {
    error: "Enter your name on one line, without special characters.",
  });

export const signInSchema = z.object({
  email: emailSchema,
  // No minimum, so a short password gets "wrong email or password", not a hint.
  password: z
    .string({ error: "Enter your password." })
    .min(1, { error: "Enter your password." })
    .max(PASSWORD_MAX_LENGTH, {
      error: `Use at most ${PASSWORD_MAX_LENGTH} characters.`,
    }),
});

/** No `role` field: unknown keys are dropped, and sign-up is always HOMEBUYER. */
export const signUpSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: z
    .string({ error: "Choose a password." })
    .min(PASSWORD_MIN_LENGTH, {
      error: `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
    })
    .max(PASSWORD_MAX_LENGTH, {
      error: `Use at most ${PASSWORD_MAX_LENGTH} characters.`,
    }),
});

export type AuthField = "name" | "email" | "password";

/** The form's error state; `null` before the first submit. Never holds the password. */
export type AuthFormState = {
  error: string;
  fieldErrors?: Partial<Record<AuthField, string[]>>;
  values?: { name?: string; email?: string };
} | null;
