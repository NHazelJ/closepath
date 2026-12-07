# Security

ClosePath stores personal data (names, emails and phone numbers of leads and homebuyers) and has three permission levels. The main risks:

- an agent reading another agent's leads;
- a buyer touching agent or broker features;
- secrets leaking from the public repo.

## OWASP Top 10:2025, applied to ClosePath

| #   | Risk                                   | How ClosePath handles it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A01 | Broken Access Control                  | Every read and write goes through the DAL (`src/server/`). It checks the session, the role and ownership (an agent's own leads only). IDs from the client are never trusted. Integration tests cover "wrong role" and "someone else's lead" for each feature. `proxy.ts` is never the only check.                                                                                                                                                                                                                                  |
| A02 | Security Misconfiguration              | Secrets live only in Vercel and GitHub env vars, and `.env*` is git-ignored. Security headers (CSP with `frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy`) come from `src/lib/security-headers.ts` and are applied to every route in `next.config.ts` (see [Security headers](#security-headers)). No debug output or stack traces in production: the app-wide error pages show only the error digest. Claude Code is denied access to `.env` files (see [Claude Code permissions](#claude-code-permissions)). |
| A03 | Software Supply Chain Failures         | `package-lock.json` is committed and CI uses `npm ci`. `npm audit` runs in CI and Dependabot alerts are on. GitHub Actions are pinned to versions. New dependencies need a reason in the PR.                                                                                                                                                                                                                                                                                                                                       |
| A04 | Cryptographic Failures                 | HTTPS everywhere (Vercel). Better Auth hashes passwords (scrypt). Session cookies are `httpOnly`, `Secure` and `SameSite=Lax`. Secrets are random and at least 32 bytes. Unsubscribe links use signed tokens.                                                                                                                                                                                                                                                                                                                      |
| A05 | Injection                              | Prisma parameterizes every query. `$queryRawUnsafe` is banned. Zod validates all input on the server. React escapes output. `dangerouslySetInnerHTML` is banned. Email templates escape the values they fill in.                                                                                                                                                                                                                                                                                                                   |
| A06 | Insecure Design                        | Abuse cases are written into the acceptance criteria: duplicate leads (F1-AC9), forged showing slots (F5-AC2), double-booking (F5-AC5), double email sends (F3-AC5). The lead form and sign-in are rate-limited.                                                                                                                                                                                                                                                                                                                   |
| A07 | Authentication Failures                | Better Auth handles sign-up, sign-in and sessions, with minimum password length and per-IP sign-in and sign-up rate limiting (5 per minute), counted in the `rateLimit` table so it holds across Vercel instances (#11). The forms use Better Auth's client, which posts to `/api/auth`, because Better Auth never rate-limits server-side `auth.api` calls (ADR-3). Sessions expire. Demo accounts are test-only and listed in the README.                                                                                        |
| A08 | Software or Data Integrity Failures    | `main` and `dev` only change through pull requests, which must pass CI, with no force-pushes. The cron route requires `CRON_SECRET`. Booking a showing runs in a database transaction.                                                                                                                                                                                                                                                                                                                                             |
| A09 | Security Logging and Alerting Failures | Failed sign-ins and authorization denials are logged on the server (Vercel logs). Lead changes are recorded in the lead timeline (who did what, when).                                                                                                                                                                                                                                                                                                                                                                             |
| A10 | Mishandling of Exceptional Conditions  | `error.tsx`, `global-error.tsx` and `not-found.tsx` boundaries, which never show the error message or stack. Actions return typed `{ ok: false, error }` results instead of throwing raw errors. Auth checks fail closed (an error means "deny"). Bookings are atomic.                                                                                                                                                                                                                                                             |

## Security headers

Set by `buildSecurityHeaders()` in `src/lib/security-headers.ts` (unit-tested), on every route through `headers()` in `next.config.ts` (#12).

| Header                    | Value                                                                                                                                                                              |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Content-Security-Policy` | `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri` and `form-action` `'self'`, `img-src 'self' blob: data:`, `upgrade-insecure-requests` (production) |
| `X-Content-Type-Options`  | `nosniff`                                                                                                                                                                          |
| `Referrer-Policy`         | `strict-origin-when-cross-origin`                                                                                                                                                  |

**Why the CSP allows `'unsafe-inline'` for scripts and styles (ADR-14):** Next.js inlines its bootstrap scripts. The strict alternative is a nonce per request, but nonces force dynamic rendering, and the Next.js CSP guide says Partial Prerendering is incompatible with them. This app runs Cache Components with PPR. The risk is lower than it sounds: React escapes all output and `dangerouslySetInnerHTML` is banned (A05), so there is no way to inject an inline script. `'unsafe-eval'` is allowed only in development.

**Images:** `img-src` needs no external hosts, because `next/image` proxies remote photos through `/_next/image` on our own origin. A new external script, style, font or frame host must be added in `security-headers.ts`, with a test.

## Security gates in the pipeline

Project 3 needs at least 4. We plan 6:

| #   | Gate                                                               | Where                                                            | Blocks merge?                   |
| --- | ------------------------------------------------------------------ | ---------------------------------------------------------------- | ------------------------------- |
| 1   | **Secrets detection:** Gitleaks                                    | Pre-commit hook and CI                                           | Yes                             |
| 2   | **Dependency scanning:** `npm audit --omit=dev --audit-level=high` | CI                                                               | Yes                             |
| 3   | **SAST:** GitHub CodeQL (free for public repos)                    | CI                                                               | Yes, for high-severity findings |
| 4   | **Security reviewer:** sub-agent in `.claude/agents/`              | Run on PRs that touch auth, the DAL or Server Actions            | Findings must be addressed      |
| 5   | **Security acceptance criteria in the Definition of Done**         | [PRD section 6](PRD.md#6-definition-of-done) and the PR template | Review checklist                |
| 6   | **OWASP Top 10 awareness**                                         | This file, summarized in `CLAUDE.md`                             | Guides every change             |

A full `npm audit`, including dev dependencies, also runs in CI as a report-only step, so nothing is hidden.

Where each gate runs (issue #9):

- `.github/workflows/ci.yml`: lint and Prettier, type check, tests with coverage against `postgres:18-alpine`, both `npm audit` steps, and Gitleaks over the full history. One job per stage, so branch protection can require each by name.
- `.github/workflows/codeql.yml`: CodeQL (`security-extended` queries) on PRs, on pushes to `dev` and `main`, and weekly.
- `.github/workflows/claude-review.yml`: the AI PR review with `claude-code-action`, structured as C.L.E.A.R. It uses `CLAUDE_CODE_OAUTH_TOKEN` (the team's subscription, not a paid API key). It is advisory and not a required check.
- `.githooks/pre-commit`: Gitleaks on the staged changes, then Prettier and ESLint on the staged files. Each clone turns it on with `npm run hooks:install`. It fails closed when `gitleaks` is not installed.
- `.claude/agents/security-reviewer.md` (#33): a read-only sub-agent. Ask Claude Code to "use the security-reviewer subagent on <range>". It walks every OWASP row above, always reports the four mandatory checks (DAL authorization, server-side Zod, injection sinks, secrets), and lists findings with severity, `file:line` and a suggested fix. Its tools are Read, Grep, Glob and Bash. Bash is limited to one read-only git command per call (`diff`, `log`, `show` and similar) by the `git-read-only.mjs` hook in the agent's frontmatter, which denies everything else. The agent can't write files, so the session that runs it saves the report in `docs/security-reviews/` (first run: [PR #44](security-reviews/pr-44-auth.md)).
- **Branch protection** on `dev` and `main` requires the CI jobs and CodeQL, and code scanning merge protection blocks high-severity alerts. These are repository settings, not files.

## Claude Code permissions

`.claude/settings.json` is committed and shared by the team. It sets what Claude Code may do in this repo.

| List      | What's in it                                                                                                                                                                                                                                                                                                                                                                                | Effect                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **allow** | Checks and tests (`npm run lint`, `typecheck`, `build`, `test*`), read-only git and `gh` commands, `gh pr comment` (#39: the CI review must post its comment, and CI can't answer an ask prompt), local `git add` and `git commit`, edits in `src/`, `e2e/`, `docs/` and the seed files, and fetching from a short list of docs sites                                                       | Runs without a prompt                                |
| **ask**   | Installing or removing packages, Prisma migrations and `db` commands, `git push`, merge, rebase, hard reset and amend, creating, reviewing or merging PRs, `gh api`, Vercel, `Remove-Item`, and edits to `package.json`, the Prisma schema and migrations, `.github/`, `.claude/settings.json`, `.mcp.json`, `next.config.ts` and `vercel.json`                                             | Always prompts, even when an allow rule also matches |
| **deny**  | Reading or editing `.env` files (`.env.example` stays readable), `*.pem` files, and secrets in the home folder (`~/.ssh`, `~/.aws`, the gh and npm tokens, Claude's own credentials). Also `rm -rf`, `Remove-Item -Recurse`, force-pushes, pushes to `main` or `dev`, `--no-verify`, `git filter-branch`, `npm publish`, and installing beta, RC, canary, alpha or `@next` versions (ADR-0) | Blocked                                              |

- **Order:** deny wins over ask, and ask wins over allow.
- **Both shells:** every shell rule is listed for Bash and for PowerShell, because Claude Code on Windows can use either.
- **Limits:** the `.env` deny rules also cover `cat`, `head` and similar shell commands, but not a script that opens the file itself. The `secret-guard.mjs` PreToolUse hook (#33) adds a third layer: it blocks Read, Grep and Glob calls on secret files, and shell commands that run a reader on one (a command that only mentions a secret file, like a commit message, is allowed), for the main session and every subagent. `.env.example` stays allowed. It is best-effort: a shell command can be phrased past any list of readers, so the deny rules and the sandbox remain the hard limits. It fails closed if it can't read the tool call.
- **Sandbox:** `sandbox.enabled` is on. On macOS, Linux and WSL2, every command not in `excludedCommands` runs in an OS sandbox. It can only write inside the project, can't read the denied files, and must ask before reaching a new network host. npm, npx, git remote commands, `gh` and Vercel are excluded, because they need the network, the npm cache or the database. Native Windows has no sandbox yet: Claude Code prints "Sandbox disabled" at startup, and the permission rules are the guard.
- **Personal overrides** go in `.claude/settings.local.json`, which is git-ignored. Don't loosen the shared file to get past a prompt.
- **Tested (Nov 18):**
  - In a headless `claude -p` run (Bash tool), `git status` ran, and `git commit --no-verify` and `git push --force` were blocked. The commit is allowed by `git commit *`, so the block shows the deny rule wins.
  - In an interactive session, `/permissions` lists the rules ([Allow](screenshots/hw4-permissions-allow.png), [Deny](screenshots/hw4-permissions-deny.png)). `git push --force --dry-run` through the PowerShell tool was [denied](screenshots/hw4-permissions-blocked.png), so the PowerShell copies of the rules work too.

## Known advisories

| Advisory                                                     | Package                                                             | Status                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GHSA-fc5q-39xc-vjpf (ReDoS, high)                            | `picomatch` <= 4.0.7, pulled in by `eslint-config-next`             | **Resolved** (no longer reported as of 2026-12-03). It was dev-only lint tooling.                                                                                                                                                                                                      |
| GHSA-ghv9-86vm-4v8m (command injection on Windows, critical) | `cross-spawn` < 7.1.0, pulled in by `eslint` and the Prisma CLI     | **Fixed** in #10: `npm audit fix` moved the lockfile to 7.1.2.                                                                                                                                                                                                                         |
| GHSA-7589-6fvf-x4pw (ReDoS, high)                            | `effect` <= 3.22.0, pinned at 3.20.0 by `prisma` → `@prisma/config` | **Overridden** in #10: `package.json` `overrides` sets `effect` to 3.22.6 (same major). It only runs in the Prisma CLI, but `npm audit --omit=dev` reports it through `@prisma/client`'s optional `prisma` peer. Remove the override once a Prisma 7 release ships a patched `effect`. |

As of 2026-12-03, `npm audit` and `npm audit --omit=dev` both report 0 vulnerabilities.

## Secrets and personal data

- **Never commit secrets.** Real values live in `.env.local` (git-ignored), Vercel environment variables, and GitHub Actions secrets. `.env.example` has placeholders only.
- **CI secrets:** `CLAUDE_CODE_OAUTH_TOKEN` (AI PR review), plus the Vercel and database values the workflows need.
- **Local database credentials:** `compose.yaml` and `.env.example` use a fixed `closepath` user and password. They only open the Docker database on your own computer, so they aren't secrets:
  - The port is bound to `127.0.0.1`, so other machines can't connect.
  - Connections through the port must use the password; a wrong one is rejected (tested Nov 19).
  - Neon credentials are different and live only in env vars.
- **All demo data is fictional,** generated by faker. Never put real people's details in seeds, tests or screenshots.
- **Screenshots and session logs** committed to `docs/` must not show personal email addresses or tokens.
