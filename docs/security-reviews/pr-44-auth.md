# Security review of PR #44 (sign-in and roles, #11)

Produced by the `security-reviewer` sub-agent (`.claude/agents/security-reviewer.md`, #33) in a headless Claude Code session on 2026-12-07, against the merged range `3aedfc0^1..3aedfc0`. The report below is its output, unedited except that absolute paths were made repo-relative.

**Follow-up check (Parker and Claude):** finding #2 was marked unconfirmed. It is confirmed: Better Auth 1.7.29 serves `/update-user` from its core routes (`node_modules/better-auth/dist/api/routes/update-user.mjs`), and `disabledPaths` is supported (`dist/api/index.mjs`).

---

## Security review: 3aedfc0^1..3aedfc0 (PR #44, issue #11, Better Auth sign-in and roles)

**Verdict:** 6 findings: 0 critical, 0 high, 2 medium, 4 low

### Findings

| #   | Severity | OWASP     | file:line                                                                 | Problem                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Suggested fix                                                                                                                                                                                                                                                                                               |
| --- | -------- | --------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | medium   | A07 / A01 | `prisma/seed.ts:27`, `prisma/seed.ts:116`, `README.md:52`, `README.md:56` | Every seeded account shares one password, `DEMO_PASSWORD`, which the public README prints next to `broker@example.com`. If the seed ever runs against the production Neon database, anyone can sign in as BROKER. The broker sees every lead and can reassign them, and in production that includes "Request info" leads from real visitors. Nothing in this range keeps the seed out of production. Whether it is ever run there is unconfirmed (`vercel.json` is not in `3aedfc0`).                                                                                                              | Seed demo passwords only in dev, test and preview. For example, make `seed()` refuse when `VERCEL_ENV === "production"`, or read the demo password from an env var in production. Or write down in `docs/security.md` that production holds only fictional data and the demo broker is accepted on purpose. |
| 2   | medium   | A05       | `src/server/auth.ts:92-100`                                               | The server-side Zod `before` hook only checks `ctx.path === "/sign-up/email"`. Better Auth also serves its other built-in endpoints at `/api/auth/*`, including `/update-user` (needs a session, accepts `name` and `image`). A signed-in buyer can call it directly and set a blank name, one longer than 100 characters, or an untrimmed one, plus any `image` string. All of these get past `signUpSchema`. React escapes the output, so there is no XSS today. Unconfirmed: no test hits `/update-user`, so this is based on Better Auth's documented core endpoints, not on code in the repo. | Run the hook's Zod check on `/update-user` too, using a schema that reuses the name rules and rejects `image`. Or block the endpoints you don't use, for example with `disabledPaths`. Add an integration test that posts to `/api/auth/update-user`.                                                       |
| 3   | low      | A09       | `src/server/auth.ts:109`                                                  | Failed sign-ins and sign-ups log the raw `email` field from the request body. That is personal data in Vercel logs. If a user types their password into the email field, the password gets logged in plain text.                                                                                                                                                                                                                                                                                                                                                                                   | Log a hash or masked form of the email (for example the first character plus the domain), or log nothing from the body and keep only the IP or rate-limit key.                                                                                                                                              |
| 4   | low      | A07       | `src/components/auth-form.tsx:55`, `src/components/auth-form.tsx:73`      | Sign-up tells the user "An account with this email already exists", which lets anyone check whether an email has an account. The 5-per-minute IP limit slows this down, and sign-in correctly gives the same message for wrong email and wrong password.                                                                                                                                                                                                                                                                                                                                           | Accept this as a usability trade-off and note it in `docs/security.md`, or use a generic message on sign-up.                                                                                                                                                                                                |
| 5   | low      | A10       | `src/components/site-header.tsx:53-57`                                    | The sign-out Server Action swallows every error (`.catch(() => undefined)`) and then redirects home. If the sign-out call fails, the user thinks they are signed out but the session cookie is still valid, which is a risk on a shared computer. It also sits in a component instead of `src/server/actions/`, which breaks the convention.                                                                                                                                                                                                                                                       | Move it to `src/server/actions/auth.ts`. Log the failure with `logSecurityEvent`, and either delete the session cookie yourself or return `{ ok: false, error }` so the UI can say so.                                                                                                                      |
| 6   | low      | A02       | `src/server/auth.ts:65-66`                                                | `secret` is passed straight from `process.env.BETTER_AUTH_SECRET` with no check. `baseURL` falls back to `http://localhost:3000`. A missing env var in a Vercel scope is not caught at startup. A missing URL fails closed (origin checks reject the request), but whether Better Auth refuses to start without a secret in production is unconfirmed.                                                                                                                                                                                                                                             | Read both through a small Zod env schema that requires a secret of at least 32 characters when `NODE_ENV === "production"`, so a misconfigured deploy fails at boot.                                                                                                                                        |

### Mandatory checks

- **DAL authorization (A01): pass.**
  - `getCurrentUser`, `getUserFromHeaders`, `assertRole` and `requireRole` (`src/server/auth.ts`) fail closed. They return null for a forged cookie or an unknown role and log every denial. Covered by `src/server/auth.int.test.ts`.
  - `role` is `input: false` (`src/server/auth.ts:73-76`) with a Prisma default of `HOMEBUYER`, so sign-up can't choose its role. A test covers this.
  - `src/proxy.ts` only does an optimistic redirect when the cookie is missing.
  - `CurrentUser` exposes only id, name, email and role.
  - No page, component or action imports Prisma. `site-header.tsx` imports `auth` from the DAL, not `db`.
  - This PR adds no reads of user-owned data, so there are no ownership checks to review yet.
- **Server-side Zod (A05): pass for sign-up, gap on other Better Auth endpoints (finding #2).**
  - Sign-up runs `signUpSchema` on the server in the `before` hook, with a test for a direct post.
  - Sign-in relies on Better Auth's own body validation, which is acceptable since the endpoint is library-owned.
  - The redirect parameter goes through `safeRedirectPath` on the server.
- **Injection sinks (A05): pass.** The diff has no `$queryRawUnsafe`, `$executeRawUnsafe`, `dangerouslySetInnerHTML`, `eval` or string-built SQL. Error messages, field errors and `user.name` render as React text. The migration is Prisma-generated DDL.
- **Secrets (A02, A04): pass, with a design note.**
  - No keys or tokens are in the diff. `.env.example` has placeholders only.
  - The integration test's `correct-horse-battery` is a test fixture.
  - The demo password is meant to be public and only protects fictional accounts, but see finding #1 for the production risk.
  - Demo emails use `example.com` / `example.test`.

### Other rows checked

- **A02 Misconfiguration:**
  - `(auth)/error.tsx` never renders the error.
  - The root `error.tsx` and `global-error.tsx` already exist at `3aedfc0`.
  - No debug output beyond the structured security log.
  - `next.config.ts` and the headers are unchanged.
  - Env checks: finding #6.
- **A03 Supply chain:**
  - `better-auth@1.7.29` is stable, and every `@better-auth/*` package is 1.7.29.
  - The lockfile diff has no prerelease versions and no `hasInstallScript` entries.
  - The lockfile is updated. The reason for the dependency is in ADR-3.
  - `@better-auth/telemetry` comes in as a dependency. Better Auth's telemetry is opt-in, but that is unconfirmed from this repo.
- **A04 Cryptography:**
  - Passwords are hashed only by Better Auth: `hashPassword` from `better-auth/crypto` in the seed, scrypt in the library.
  - A test checks that the stored hash doesn't contain the plain password.
  - Cookies are httpOnly and SameSite=Lax, which a test asserts. `Secure` is left to Better Auth's HTTPS and production default and isn't covered by a test.
- **A06 Insecure design:**
  - Sign-in and sign-up are rate-limited at 5 per minute per IP, stored in the database, with a test.
  - The limit is per IP only, with no per-account lockout. That is acceptable at this scale.
- **A07 Authentication:**
  - The forms post through `authClient` to `/api/auth`, so the rate limit applies.
  - `safeRedirectPath` blocks `//host`, `/\host`, absolute URLs, other schemes, control characters and redirect loops back to the auth pages, and is unit-tested.
  - Better Auth checks the Origin header on POSTs to `/api/auth`.
  - See findings #1 and #4.
- **A08 Integrity:**
  - Only a `.claude` Stop-hook change (`ab77251`, commit message only). No CI or branch-protection files changed.
  - No cron routes or bookings are in this change.
- **A09 Logging:**
  - Sign-in and sign-up failures, access denials and session errors are logged as JSON. A test confirms the password is not logged.
  - The raw email is logged: finding #3.
- **A10 Exceptional conditions:**
  - `getUserFromHeaders` catches errors and returns null (fails closed).
  - `assertRole` throws typed errors.
  - The auth form returns typed state instead of throwing.
  - The `(auth)` error and loading boundaries are present.
  - Sign-out: finding #5.

### Not reviewed

- Vercel runtime env values (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` per scope), and whether the seed is ever run against the production Neon database.
- How preview URLs are trusted. No `trustedOrigins` is set in this range, so sign-in on a preview URL probably fails closed if `BETTER_AUTH_URL` is the production URL.
- Which client IP Better Auth takes from `x-forwarded-for` behind Vercel (first or last value), which affects whether the rate limit can be spoofed. I could only inspect git objects, not `node_modules`.
- Better Auth's built-in endpoint list and defaults (`/update-user`, telemetry, the secret check in production). These are inferred from the library's documented behavior, not verified in source.
- `.claude/hooks/` changes from commit `ab77251` were not read in full.
- `src/components/auth-form.test.tsx`, `src/lib/auth-rules.test.ts` and `docs/standups/parker-standup.md` were skimmed through the diff stat only.

Files reviewed, read with `git show 3aedfc0:<path>`:

- `src/server/auth.ts`
- `src/lib/auth-rules.ts`
- `src/proxy.ts`
- `src/lib/auth-client.ts`
- `src/app/api/auth/[...all]/route.ts`
- `src/components/auth-form.tsx`
- `src/components/site-header.tsx`
- `src/app/(auth)/sign-in/page.tsx`
- `src/app/(auth)/sign-up/page.tsx`
- `src/app/(auth)/error.tsx`
- `src/server/auth.int.test.ts`
- `prisma/seed.ts`
- `prisma/schema.prisma`
- `prisma/migrations/20261205185343_auth_rate_limit/migration.sql`
- `README.md`
