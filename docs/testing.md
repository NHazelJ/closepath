# Testing Strategy

## Principles

1. **Test-first (TDD) for every piece of domain logic.** Red, then green, then refactor, one acceptance criterion at a time.
2. **Tests describe behavior from the PRD.** Every test name starts with the AC ID it covers, for example `F2-AC5 gives +25 for a non-cancelled showing request`.
3. **Test behavior, not implementation.** Assert on outputs and visible UI, not on private functions or internal calls.
4. **Edge cases are part of the work:** boundaries (exactly 7 days, exactly 9:00), empty lists, invalid input, and wrong role.
5. **Deterministic tests.** Never read the real clock in domain code; pass `now`. Use fixed dates, a fixed time zone (`America/Los_Angeles`) and a fixed faker seed.

## Test pyramid

| Level          | Tool                       | What it covers                                                                                                     | File pattern           | Runs                                            |
| -------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------- | ----------------------------------------------- |
| Unit           | Vitest                     | Pure domain rules in `src/lib/domain`, Zod schemas, small utils                                                    | `__tests__/*.test.ts`  | Every commit and PR                             |
| Component      | Vitest + Testing Library   | Client components: forms, filters, error and empty states                                                          | `__tests__/*.test.tsx` | Every PR                                        |
| Integration    | Vitest + real Postgres     | DAL functions and Server Actions: auth and role checks, Prisma queries, transactions (double-booking)              | `*.int.test.ts`        | Every PR (CI uses a Postgres service container) |
| End-to-end     | Playwright                 | Whole user flows in a real browser against `next build` + `next start`                                             | `e2e/*.spec.ts`        | Every PR                                        |
| Property-based | fast-check (inside Vitest) | Invariants that must hold for any input                                                                            | `*.property.test.ts`   | Every PR                                        |
| Mutation       | Stryker (not set up)       | How well the unit tests catch bugs in `src/lib/domain`. Skipped, see [Mutation testing](#mutation-testing-stryker) | (none)                 | Not run                                         |

**Where test files live:** in a `__tests__/` folder beside the code they test, for example `src/lib/domain/__tests__/lead-scoring.test.ts` for `src/lib/domain/lead-scoring.ts`, and `prisma/__tests__/seed.int.test.ts` for `prisma/seed.ts`. Tests import the code under `src/` through the `@/` alias. The Vitest globs (`src/**/*.test.ts` and so on) find them at any depth. Under `src/app/`, the leading underscore makes `__tests__` a private folder, so Next.js never turns it into a route.

## The TDD loop and commit convention

For each acceptance criterion:

| Step         | What you do                                                                                                      | Commit message                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Red**      | Write the smallest test for the next AC. Run it and watch it fail for the right reason. Commit the failing test. | `test(scoring): F2-AC5 add failing test for showing bonus (red)` |
| **Green**    | Write the minimum code that makes it pass. Do not touch the test.                                                | `feat(scoring): F2-AC5 add showing bonus (green)`                |
| **Refactor** | Clean up names and duplication. All tests stay green.                                                            | `refactor(scoring): extract recency points helper`               |

Rules:

- **The red commit must contain a failing test.** That is the evidence graders look for in the git history.
- **Never edit or delete a test to make it pass** during the green step. If the test was wrong, fix it in its own commit and say why.
- **Never skip tests or lower coverage thresholds** to get green.
- **Hooks and CI allow red commits.** The pre-commit hook only runs secret scanning, formatting and lint, not tests. CI runs on the PR as a whole, which must be green before merging.
- **PRs keep every commit.** Merge commits only, never squash, so the red, green and refactor commits stay visible.

## Coverage

- **Tool:** `@vitest/coverage-v8`.
- **Thresholds:** 70% for lines, branches, functions and statements, set in `vitest.config.mts`. CI fails below them.
- **Target:** domain logic in `src/lib/domain` aims for 90% or more.
- **Excluded:** generated code (Prisma client), `src/components/ui` (shadcn primitives), config files, and type-only files.

## Integration test database

- **CI:** GitHub Actions starts a `postgres:18-alpine` service container, the same image as `compose.yaml`. The workflow runs `prisma migrate deploy`, then the tests.
- **Locally:** the `closepath_test` database in the Docker container (`docker compose up -d`), via `DATABASE_URL` in `.env.test`. It is separate from `closepath_dev`, so tests never wipe the data you use with `npm run dev`. Without Docker, use a Neon branch named `test` instead (see ADR-12 in [architecture.md](architecture.md)). Never point tests at the production database.
- **Isolation:** each test file calls `resetTables(db, [...])` from `src/server/test-utils/reset-db.ts` (or `"all"`) in `beforeEach`, then inserts only the rows it needs. It deletes children before parents in one transaction, with Prisma `deleteMany` (no raw SQL).
- **Guard:** `src/test/load-test-env.ts` loads `.env.test` (a `DATABASE_URL` already in the shell or CI wins) and refuses to run unless the database name contains `test`. Integration files run one at a time because they share the database.
- **Setup:** `docker compose up -d`, then `npm run db:test:migrate`, then `npm run test:int`.

## End-to-end flows (Playwright)

At least one is required for Project 3. These are built (#20), in `e2e/`:

1. **Lead capture (F1 to F2), `lead-capture.spec.ts`:** a visitor opens a Pasadena listing and sends "Request info". The seeded Pasadena rule routes the lead to agent 1, who signs in and sees it at the top of today's call list.
2. **Search (F1-AC2 to F1-AC5), `listing-search.spec.ts`:** combined filters and a sort land in the URL and every result matches; a search with no matches offers "Clear filters"; invalid filter values are ignored with a message.
3. **Sign-up and saved homes (F1-AC7), `saved-homes.spec.ts`:** a visitor's "Save" goes to sign-in, then sign-up, then back to the listing; the new homebuyer saves the home, finds it on `/saved`, and unsaves it.
4. **Routing (F4), `routing.spec.ts`:** the broker adds a rule for Torrance (no seeded rule names it) and a new Torrance lead goes to that rule's agent (F4-AC3). Leads no rule can place, including an Irvine lead whose rule names the inactive agent, go one to each active agent (F4-AC4, F4-AC5). An agent who opens `/broker` gets "Forbidden" (F4-AC1).
5. **Reassignment (F4-AC6), `reassign.spec.ts`:** the broker moves a lead to another agent; the timeline shows "Reassigned" with both names, and the lead table shows the new agent. The new agent's notification email isn't checked, since the outbox has no page yet.

A **Showing (F5)** flow was planned, but F5 is out of scope for this release (Sprint 2), so it has no spec.

How it runs:

- **Database:** `closepath_test`. The global setup (`e2e/global-setup.ts`) refuses any database whose name lacks `test`, then runs `npm run db:test:e2e-data`: `prisma migrate deploy`, then `e2e/reset-db.ts` empties every table with `resetTables` and loads the demo seed (never `prisma migrate reset`). So E2E and the integration tests share that database, and each run starts from the same data.
- **Server:** Playwright starts `next start` on port 3100 with the test `DATABASE_URL` and a matching `BETTER_AUTH_URL`, so `.env.local` (the dev database) is never used. Build first with `npm run build`, from a normal terminal (inside a Claude Code session, Turbopack can't bind its worker port). Don't use `next build --webpack` for E2E: it ships Tailwind unprocessed, so pages render unstyled and clicks land on the wrong element.
- **Browser:** Chromium only, one worker (the specs share the seeded database).
- **Rate limits:** sign-in and sign-up allow 5 per minute per IP, and "Request info" 5 per 10 minutes (ADR-16). So each browser context sends its own `x-forwarded-for` address from 203.0.113.0/24, a range reserved for documentation (`newPage` in `e2e/helpers.ts`).
- **Hidden pages:** after a client-side navigation, Next.js keeps the previous page in the DOM, hidden. Wait for the new page (its URL and a heading) before reading it, and filter label lookups to visible elements.
- **CI:** the `E2E (Playwright)` job in `ci.yml` starts the same `postgres:18-alpine` service, generates a throwaway `BETTER_AUTH_SECRET`, builds, and runs the specs. A failed run uploads the HTML report.
- **Locally:** `docker compose up -d`, `npx playwright install chromium` once, then `npm run build && npm run test:e2e`.

## Property-based tests (fast-check)

| Property                                                                                       | AC     |
| ---------------------------------------------------------------------------------------------- | ------ |
| Lead score is always an integer from 0 to 100, and the same input always gives the same output | F2-AC8 |
| Adding a saved home or an inquiry never lowers the score                                       | F2-AC5 |
| Round-robin: after any number of leads, active agents' counts differ by at most 1              | F4-AC4 |

All three are in `src/lib/domain/__tests__/*.property.test.ts`. The two F5 properties (showing overlap is symmetric, and offered slots avoid confirmed showings and stay in business hours) were planned, but F5 is out of scope for this release, so they aren't written.

## Mutation testing (Stryker)

**Skipped (Dec 12, #20).** Stryker is not installed and has no config or report. It was planned as a bonus (+3) and dropped by team decision. The property-based tests above and the 70% coverage gate cover `src/lib/domain` in the meantime.

The original plan, kept in case we add it later:

- **Scope:** `src/lib/domain/**`.
- **Goal:** a mutation score of 70% or higher. The report is saved under `reports/mutation/`, and the score is noted in the sprint retrospective.
- **Surviving mutants:** each one becomes a new test, or is explained.

## Commands

These scripts are added to `package.json` as each tool is installed:

| Command                    | Purpose                                                            |
| -------------------------- | ------------------------------------------------------------------ |
| `npm test`                 | Unit tests (Vitest project `unit`), run once                       |
| `npm run test:watch`       | Vitest in watch mode while doing TDD                               |
| `npm run test:int`         | Integration tests against the test database                        |
| `npm run test:coverage`    | Unit and integration tests with the coverage report and thresholds |
| `npm run test:e2e`         | Playwright end-to-end tests (build first; see above)               |
| `npm run db:test:e2e-data` | Migrate, empty and seed `closepath_test` (the E2E setup runs it)   |
