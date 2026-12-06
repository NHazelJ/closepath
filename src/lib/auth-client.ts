import { createAuthClient } from "better-auth/react";

/**
 * #11 Better Auth's browser client. Sign-in and sign-up go through it, so they hit
 * /api/auth (Better Auth's handler), where the per-IP rate limit applies (A07).
 * Better Auth does not rate-limit server-side `auth.api` calls.
 * The base URL defaults to the current origin.
 */
export const authClient = createAuthClient();
