# CLAUDE.md

Guidance for Claude Code in the **ClosePath** repo: a free, front-office app for a small real estate brokerage. Homebuyers search listings and request showings. Agents work a scored lead list with automated follow-up. The broker routes leads and watches team stats. This is CS6983 Project 3 (HW4 is done in the same repo).

## Imported context

These files load into every session. Keep them accurate.

- @AGENTS.md (this Next.js version has breaking changes; read `node_modules/next/dist/docs/` before using any Next.js API)
- @docs/PRD.md (roles, the five features F1 to F5, acceptance criteria such as `F2-AC5`, Definition of Done)
- @docs/architecture.md (stack, ADRs, data model, folder layout, environments)
- @docs/testing.md (TDD loop, commit convention, test pyramid, coverage rules)
- @docs/security.md (OWASP Top 10:2025 mapping, security gates, known advisories)

Keep a space after each import path. Punctuation touching the path (such as `@docs/PRD.md:`) becomes part of the file name, and the import silently fails.

Read these when needed (not imported):

- `docs/context-management.md`: session strategy.
- `docs/rubric-checklist.md`: grading checklist.
- `docs/sprints/`, `docs/standups/`: sprint notes.

## Commands

| Command                                        | What it does                                                                                                                                                                                                                                          | Status |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `npm run dev`                                  | Dev server at http://localhost:3000 (Turbopack)                                                                                                                                                                                                       | ready  |
| `npm run build`                                | Production build                                                                                                                                                                                                                                      | ready  |
| `npm run lint`                                 | ESLint (flat config, `next/core-web-vitals` + TypeScript)                                                                                                                                                                                             | ready  |
| `npm run typecheck`                            | `next typegen && tsc --noEmit` (generates route types such as `LayoutProps` first, so it works on a fresh clone)                                                                                                                                      | ready  |
| `npm test` / `npm run test:watch`              | Vitest unit tests (`vitest.config.mts`, project `unit`)                                                                                                                                                                                               | ready  |
| `npm run test:int`                             | Integration tests (`*.int.test.ts`) against `closepath_test`. Needs Docker and `DATABASE_URL` from `.env.test` or the shell; refuses a database whose name lacks `test`                                                                               | ready  |
| `npm run test:coverage`                        | Unit and integration tests with the 70% coverage thresholds (needs the test database)                                                                                                                                                                 | ready  |
| `npm run test:e2e`                             | Playwright E2E (`e2e/*.spec.ts`, Chromium) against `next start` on port 3100. Build first with `npm run build` from a normal terminal (not `--webpack`: it skips Tailwind). The setup empties and seeds `closepath_test` (`npm run db:test:e2e-data`) | ready  |
| `npm run format` / `npm run format:check`      | Prettier: rewrite files, or only report the ones that need formatting                                                                                                                                                                                 | ready  |
| `npm run hooks:install`                        | Turn on the pre-commit hook in `.githooks/` (Gitleaks, then Prettier and ESLint on staged files). Needs the `gitleaks` binary                                                                                                                         | ready  |
| `docker compose up -d` / `docker compose down` | Start or stop the local PostgreSQL 18 (`closepath_dev` and `closepath_test`). Docker Desktop must be running. `down -v` also deletes the data                                                                                                         | ready  |
| `npm run db:migrate` / `npm run db:seed`       | Create and apply migrations on `closepath_dev` / load the demo data into empty tables (`npx prisma migrate reset` wipes and reseeds)                                                                                                                  | ready  |
| `npm run db:test:migrate`                      | Apply migrations to `closepath_test` (any `db:test:*` script loads `.env.test`)                                                                                                                                                                       | ready  |
| `npm run db:listings`                          | Regenerate `prisma/seed/listings.json` (fixed seed; commit the result)                                                                                                                                                                                | ready  |

Do not run a command marked "added with ..." until it exists in `package.json`.

## Stack

Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4 + shadcn/ui, PostgreSQL 18 (Neon in the cloud, Docker locally), Prisma 7, Better Auth, Zod, Vitest, Playwright, fast-check. (Stryker mutation testing was planned and skipped; see docs/testing.md.) Deployed on Vercel. CI runs on GitHub Actions. **Everything must stay free:** no paid APIs or services.

**Database driver:** Prisma uses `@prisma/adapter-pg`, never `@prisma/adapter-neon`. The Neon adapter can't reach the Docker or CI database; the `pg` adapter works with all three, and only `DATABASE_URL` changes (ADR-12).

**Stable releases only.** Never install beta, RC, canary, alpha or `next` versions. Check `npm view <pkg> dist-tags` first, because some `latest` tags point to pre-releases. Example: `prisma`'s `latest` tag is an 8.0 RC, so install `prisma@7` and `@prisma/client@7`.

## Architecture rules

- **Server Components by default.** Add `"use client"` only to the small interactive pieces, as low in the tree as possible.
- **All data access goes through the DAL in `src/server/`** (marked `import "server-only"`). It checks session, role and ownership. Pages, components and actions never import Prisma directly.
- **Mutations are Server Actions in `src/server/actions/`,** always in this order: validate with Zod, authorize, mutate, then update the cache (`updateTag`, `revalidateTag` or `refresh`). Return `{ ok: true, data }` or `{ ok: false, error }`; don't throw raw errors at the UI.
  - **Exception: sign-in and sign-up** use Better Auth's client (`src/lib/auth-client.ts`), which posts to `/api/auth`. Better Auth only rate-limits requests to that handler, never server-side `auth.api` calls (ADR-3). Sign-out stays a Server Action.
- **Business rules are pure functions in `src/lib/domain/`:** no Prisma, no `fetch`, no `Date.now()`. Pass `now` in. This is where TDD happens.
- **`src/proxy.ts`** (not `middleware.ts`, which was renamed in Next.js 16) only does optimistic redirects. Real authorization lives in the DAL.
- **Cache Components are on.**
  - Public listing data may use `"use cache"` + `cacheTag`.
  - User-specific data is read inside `<Suspense>` and never put in a shared cache.
  - Request APIs (`cookies()`, `headers()`, `params`, `searchParams`) are async: `await` them.
- **Security headers live in `src/lib/security-headers.ts`** (applied in `next.config.ts`). The CSP is static, not nonce-based, so PPR keeps working (ADR-14). A new external script, style, font or frame host must be added there, with a test.
- **Deploys:** Vercel builds with `prisma migrate deploy && next build` (`vercel.json`, ADR-13). A migration ships with the PR that needs it, and its preview deploy runs it first.
- **Email only goes through the email adapter,** which writes to the outbox and optionally sends via Resend. Never call Resend directly from features.

## Coding conventions

- **TypeScript:**
  - Strict.
  - No `any`: use `unknown` and narrow it.
  - No `!` non-null assertions outside tests.
  - Prefer `type` over `interface` unless extending.
- **Naming:**
  - Files and folders: `kebab-case`.
  - React components: `PascalCase`.
  - Hooks: `useThing`.
  - Constants: `SCREAMING_SNAKE_CASE`.
  - Zod schemas end in `Schema` (`leadFormSchema`).
- **Exports:** named exports everywhere, except the files Next.js requires to have a default export (`page.tsx`, `layout.tsx` and so on).
- **Imports:** use the `@/` alias for anything under `src/`. No deep relative paths (`../../..`).
- **Data:**
  - Prices are whole-dollar integers.
  - Timestamps are UTC `Date` objects in the database.
  - Format times for display in `America/Los_Angeles` with `Intl.DateTimeFormat`.
- **UI:**
  - Use Tailwind classes and shadcn/ui from `src/components/ui`; no inline styles.
  - Use components from `src/components/ui`. If one is missing, add it with `npx shadcn add <name>` instead of copying its classes.
  - Every page has loading, empty and error states.
  - Forms have labels and inline errors.
  - Images have `alt` text.
- **Formatting:** formatting and lint must pass with zero warnings (Prettier and ESLint).

## Testing strategy (summary of docs/testing.md)

- **TDD for domain logic and every acceptance criterion:**
  - **Red:** commit the failing test (`test(scope): F2-AC5 ... (red)`).
  - **Green:** commit the minimal code (`feat(scope): F2-AC5 ... (green)`).
  - **Refactor:** commit the cleanup (`refactor(scope): ...`).
- **Test names start with the AC ID.** Tests live in a `__tests__/` folder beside the code they cover (`src/lib/domain/__tests__/lead-scoring.test.ts` tests `src/lib/domain/lead-scoring.ts`); unit tests are `*.test.ts`. Integration tests use a real database (`*.int.test.ts`). E2E tests live in `e2e/*.spec.ts`.
- **Don't game the tests:**
  - Never change or delete a test to make it pass.
  - Never skip tests.
  - Never lower the 70% coverage thresholds.
- **Done means verified:** a task is not done until `lint`, `typecheck` and the relevant tests pass. Run them and report the result.

## Git and PR workflow

- **Branches:**
  - One per GitHub issue: `feat/<issue#>-short-name`, `fix/...`, `test/...`, `docs/...`, `chore/...`.
  - `dev` is the integration branch. `main` is production and only receives `dev` at sprint end.
  - Both `dev` and `main` are protected: changes go through a PR, with no force-pushes.
- **Commits:**
  - Use Conventional Commits.
  - Keep them small and focused.
  - When Claude wrote the change, add a `Co-Authored-By: Claude ...` trailer.
- **PRs:**
  - Target `dev`.
  - Merge with a **merge commit only** (squash is disabled so red, green and refactor commits stay in history).
  - Every PR description ends with an **AI disclosure** section: the line "Co-authored with Claude Opus 5.5 (Claude Code).", then the three fields the course asks for: **AI-generated** (approximate %), **Tool**, and **Human review** (what the human did or checked).
  - Selected PRs get a C.L.E.A.R. review from the partner.
- **Commit email:** commit with the GitHub `noreply` email; never a personal address.

## Security (OWASP Top 10:2025, details in docs/security.md)

1. **A01 Broken Access Control:** check role + ownership in the DAL on every read and write.
2. **A02 Security Misconfiguration:** set security headers; no stack traces in production; secrets only in env vars.
3. **A03 Software Supply Chain Failures:** use `npm ci`, keep the lockfile, run `npm audit`, and justify every new dependency.
4. **A04 Cryptographic Failures:** HTTPS; leave password hashing to Better Auth; httpOnly/Secure cookies; sign unsubscribe tokens.
5. **A05 Injection:** use Prisma queries and Zod validation; no `$queryRawUnsafe` and no `dangerouslySetInnerHTML`.
6. **A06 Insecure Design:** abuse cases are acceptance criteria (duplicates, forged slots, double-booking, double sends).
7. **A07 Authentication Failures:** Better Auth sessions with rate-limited sign-in; demo accounts are test-only.
8. **A08 Software or Data Integrity Failures:** protected branches, CI must pass, `CRON_SECRET` on cron routes, transactions for bookings.
9. **A09 Security Logging and Alerting Failures:** log auth failures and denials; lead timeline as an audit trail.
10. **A10 Mishandling of Exceptional Conditions:** error boundaries, typed action results, and fail closed.

## Do

- Read the PRD acceptance criteria for the feature before planning or coding. Cite AC IDs in tests, commits and PRs.
- For any non-trivial feature, use **Explore, then Plan, then Implement, then Commit**:
  - explore with Glob/Grep/Read;
  - plan in Plan mode;
  - implement;
  - commit in small steps.
- Check `node_modules/next/dist/docs/` before writing Next.js code. Follow deprecation notices.
- Keep business rules pure and in `src/lib/domain/`, with tests written first.
- Use generated, fictional data only (faker with a fixed seed, `prisma/seed/listings.json`).
- Update this file and `docs/` in the same PR when a convention or decision changes.
- Ask before adding a dependency, changing the database schema, or touching CI and deploy config.

## Don't

- Don't read, print, or commit `.env*` files, tokens or keys. Use `.env.example` for placeholders.
- Don't loosen `.claude/settings.json` (the allow, ask and deny lists and the sandbox; see `docs/security.md`) to get past a prompt or a block. Personal overrides go in `.claude/settings.local.json`, which is git-ignored.
- Don't add paid services or API calls, including in-app AI or Anthropic API calls in app code. The project must cost $0.
- Don't install beta, RC, canary or alpha packages. Use the newest stable release (see Stack).
- Don't create `middleware.ts`, and don't rely on `proxy.ts` for authorization.
- Don't query Prisma outside `src/server/`, and don't pass full database records to client components; select only needed fields.
- Don't use `any`, `@ts-ignore`, `eslint-disable`, `$queryRawUnsafe` or `dangerouslySetInnerHTML` to make something work.
- Don't push to `main` or `dev` directly, force-push, squash-merge, or rewrite pushed history.
- Don't skip or weaken tests, or mark work done without running the checks.
- Don't put real people's names, emails or phone numbers in code, seeds, tests, logs or screenshots.

## Context management

- **One session per task:** feature, bug or doc. Start it with a clear goal. Use `/clear` when switching tasks.
- **When the context gets long** (check `/context`), use `/compact` with a focus, for example `/compact keep the F5 plan and open TODOs`.
- **To resume:** `claude --continue` picks up the last session; `claude --resume` picks a specific one.
- **Save each session that is HW4/P3 evidence** with `/export` into `docs/session-logs/NN-topic.txt`, with personal emails removed.
- **Use sub-agents for wide searches or reviews** so the main context stays small. Before opening a PR that touches auth, the DAL, Server Actions or config, run the `security-reviewer` sub-agent on the branch.
- Details: `docs/context-management.md`.

## Changelog

- **v1** (Nov 18): generated by `/init`. Commands, stack and the scaffold's file layout only.
- **v2** (Nov 18): rewritten for ClosePath.
  - Added `@imports` (AGENTS.md, PRD, architecture, testing, security).
  - Added architecture rules, conventions, the TDD strategy, git workflow, the OWASP Top 10:2025 summary, do's and don'ts, and context management.
  - Added the team rule: stable package releases only (no beta or RC).
  - Removed the starter-template details that /init documented (fonts, default page), since they will be replaced.
- **v2.1** (Nov 18): added the shared permissions file (`.claude/settings.json`) and the rule not to loosen it.
- **v2.2** (Nov 18): fixed the `@imports`. Each path had a colon right after it (`@AGENTS.md:`), which Claude Code read as part of the file name, so none of the 5 files loaded. Found because `/context` listed only `CLAUDE.md` (4.4k tokens) under memory files; a headless test confirmed it before and after the fix.
- **v2.3** (Nov 18): set the PR AI-disclosure format: a co-author line, then AI-generated, Tool and Human review.
- **v2.4** (Nov 19): local PostgreSQL 18 in Docker (`compose.yaml`) for development and integration tests, and Prisma's standard `pg` adapter instead of the Neon adapter (ADR-12). Added the Docker commands.
- **v2.5** (Dec 4): CI and security gates (#9): `.github/workflows/` (CI, CodeQL, Claude C.L.E.A.R. review) and the Gitleaks pre-commit hook (`npm run hooks:install`).
- **v2.6** (Dec 4): Prisma 7 is in (#10). Marked the database commands ready and added `test:int`, `db:test:migrate` and `db:listings`. Unit and integration tests are separate Vitest projects. The generated client lives in `src/generated/prisma` (git-ignored, built by `postinstall`).
- **v3** (Dec 4): Claude Code hooks, skills and MCP servers (#16, #27, #31, #32).
  - **Hooks** (`.claude/hooks/`, registered in `.claude/settings.json`):
    - `PreToolUse` `slack-guard.mjs`: Slack MCP calls may only reach the #standup channel.
    - `PreToolUse` `secret-guard.mjs` (v3.4): blocks reads of secret files (`.env*` except `.env.example`, keys, `id_*`, `.npmrc`, credentials): Read, Grep and Glob calls whose path names one, and Bash or PowerShell commands that run a reader (`cat`, `grep`, `sed`, `node`, `cp` ...) on one. Commands that only mention a secret file, such as a commit message, are allowed. Runs for subagents too.
    - `PreToolUse` `standup-git-guard.mjs`: syncs your standup file before a commit and blocks a push while it has uncommitted changes.
    - `SessionStart` / `SessionEnd` `standup-loop.mjs`: starts and stops the 20-minute standup sync.
    - `Stop` `stop-tests.mjs`: runs `npm test` when Claude ends a turn. Failing tests block the stop and send Claude the output; it skips when `stop_hook_active` is set, so it never loops, and when the latest commit is a TDD red commit (subject ends in `(red)`), whose tests are meant to fail.
  - **Skills** (`.claude/skills/`): `/standup` (v1 kept as `/standup-v1`) and `/report-bug` (v1 kept as `/report-bug-v1`).
  - **MCP servers** (`.mcp.json`): Slack (HTTP, OAuth) and GitHub (stdio, token from the `GITHUB_PERSONAL_ACCESS_TOKEN` env var).
  - **Agents:** none at v3; `security-reviewer` was added in v3.4.
- **v3.1** (Dec 5): the `Stop` hook lets the turn end when the latest commit is a red commit (`... (red)`), so the TDD red step (docs/testing.md) no longer forces Claude to write the green code early (#11).
- **v3.2** (Dec 5): sign-in and sign-up go through Better Auth's client instead of Server Actions, so the rate limit applies (#11). Added as an exception under the Server Actions rule.
- **v3.3** (Dec 5): deploy setup and security headers (#12). Added the rules for `src/lib/security-headers.ts` (static CSP, ADR-14) and for deploys (`vercel.json` migrates, then builds, ADR-13).
- **v3.4** (Dec 7): the `security-reviewer` sub-agent (`.claude/agents/security-reviewer.md`, #33). It reviews a diff range read-only against the OWASP table in docs/security.md and reports severity, `file:line` and a fix. Run it on PRs that touch auth, the DAL, Server Actions or config: "use the security-reviewer subagent on origin/dev...HEAD". Its Bash is limited to read-only git commands by `.claude/hooks/git-read-only.mjs`, declared in its frontmatter. It can't write files, so the session that runs it saves the report in `docs/security-reviews/`. Also added the `secret-guard.mjs` PreToolUse hook, so every session and subagent, the reviewer included, is kept away from secret files by a hook as well as by the deny rules and the sandbox.
- **v3.5** (Dec 7): tests moved from beside their source file into a `__tests__/` folder beside it (for example `src/lib/domain/__tests__/`). The Vitest globs already match any depth, so no config changed. Updated docs/testing.md and the SPEC.md file table.
- **v3.6** (Dec 8): "Request info" (#14). App forms that need a rate limit use our own `FormRateLimit` table through `checkFormRateLimit` (`src/server/rate-limit.ts`), never Better Auth's `rateLimit` table (ADR-16). New Request-info leads go to the listing's agent until F4 routing exists (ADR-15).
- **v3.7** (Dec 8): saved homes (#14). Helpers shared by Server Action files (`formField`, `firstError`, `runAction`) live in `src/server/actions/form-helpers.ts`, because a `"use server"` file may only export actions.
- **v3.8** (Dec 11): F4 routing now assigns new Request-info leads (`assignNewLeadAgent` in `createInquiry`, ADR-15 updated), after the duplicate check. Names (sign-up and Request info) must be one line with no control characters.
- **v3.9** (Dec 13): README rewrite and polish (#21). The README now has the feature status (F1, F2 and F4 done; F3 and F5 future work, #17 and #19), the Mermaid architecture diagram, full setup steps, the production URL (`closepath-liard.vercel.app`, also fixed in architecture.md), demo sign-ins, the Claude Code workflow and the `/report-bug` v1 to v2 note. The home page links to the listings and sign-in and no longer promises unbuilt features.
- **v3.9** (Dec 12): Playwright E2E is in (#20): `npm run test:e2e`, two flows in `e2e/`, and an `E2E (Playwright)` CI job. Stryker mutation testing is skipped (noted in docs/testing.md).
