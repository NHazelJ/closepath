# Architecture

## System overview

```mermaid
flowchart LR
  subgraph Users
    V[Visitor / Homebuyer]
    A[Agent]
    B[Broker]
  end

  subgraph Vercel["Vercel (Hobby)"]
    P[proxy.ts<br/>optimistic redirects only]
    RSC[Server Components<br/>pages and layouts]
    SA[Server Actions<br/>mutations]
    RH[Route Handlers<br/>/api/cron, /api/auth]
    DAL[Data Access Layer<br/>src/server: auth + role checks]
    DOM[Domain logic<br/>src/lib/domain: pure functions]
    EM[Email adapter]
  end

  DB[(Neon PostgreSQL<br/>via Prisma 7)]
  OUT[(In-app outbox table)]
  RS[Resend free tier<br/>optional]
  CRON[Vercel Cron<br/>daily]

  V & A & B --> P --> RSC
  RSC --> DAL
  SA --> DAL
  RH --> DAL
  DAL --> DOM
  DAL --> DB
  DAL --> EM
  EM --> OUT
  EM -.-> RS
  CRON --> RH
```

```mermaid
flowchart LR
  F[feature branch] -->|PR + CI| D[dev] -->|sprint-end PR + CI| M[main]
  F -.->|Vercel preview deploy| PV[preview URL]
  M -->|production deploy| PR[closepath-liard.vercel.app]
```

## Stack

| Layer      | Choice                                                                      | Why                                                                                                                                                                                                                                                                        |
| ---------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework  | Next.js 16 (App Router), React 19, TypeScript (strict)                      | One full-stack codebase. Course standard. Vercel preview deploys.                                                                                                                                                                                                          |
| UI         | Tailwind CSS 4 + shadcn/ui                                                  | Accessible components we own and can edit. No runtime CSS cost.                                                                                                                                                                                                            |
| Database   | PostgreSQL 18: Neon (free tier) in the cloud, Docker on our own computers   | Relational data (leads, showings, rules). Neon is free and works with Vercel. Docker gives each of us a local copy for development and tests. See ADR-12.                                                                                                                  |
| ORM        | Prisma 7 with the standard PostgreSQL driver adapter (`@prisma/adapter-pg`) | Type-safe queries, migrations, seed script. Queries are parameterized (no SQL injection). The same adapter works with Neon, the local Docker database and CI (ADR-12). Pin `prisma@7`, because npm's `latest` tag for the `prisma` CLI points to an 8.0 release candidate. |
| Auth       | Better Auth (email + password, roles)                                       | See ADR-3.                                                                                                                                                                                                                                                                 |
| Validation | Zod                                                                         | One schema validates forms on the client and the server.                                                                                                                                                                                                                   |
| Email      | Outbox table + Resend free tier (optional)                                  | See ADR-6.                                                                                                                                                                                                                                                                 |
| Testing    | Vitest, Testing Library, Playwright, fast-check, Stryker                    | See [testing.md](testing.md).                                                                                                                                                                                                                                              |
| CI/CD      | GitHub Actions + Vercel                                                     | Free on a public repo. See [security.md](security.md) for the security gates.                                                                                                                                                                                              |

## Architecture decisions (ADRs)

**ADR-0: Stable releases only.** Every dependency uses its newest stable release, never beta, RC, canary or alpha. This is a team decision (Nov 18). Before installing, check `npm view <pkg> dist-tags`, because some `latest` tags point to pre-releases.

**ADR-1: Next.js 16 App Router as the full stack.** Pages, mutations (Server Actions) and APIs (Route Handlers) live in one app. This version differs from older Next.js: `middleware.ts` is now `proxy.ts`, request APIs such as `cookies()` and `params` are async, and Cache Components are on (ADR-11). Always check `node_modules/next/dist/docs/` first.

**ADR-2: PostgreSQL on Neon with Prisma.** The data is relational (a lead has activities, showings and an agent). Neon's free tier includes branching, so previews can use a separate database branch from production. Local development and tests use Docker instead (ADR-12).

**ADR-3: Better Auth instead of Auth.js.** The rubric accepts "Auth.js/NextAuth, Clerk, or equivalent." As of Nov 2026, Auth.js v5 is still in beta (`5.0.0-beta.32`). Better Auth is stable (1.7.x), supports Next.js 16 and Prisma 7, has email and password sign-in with built-in rate limiting, and is the first library the Next.js auth guide lists. Each user has a `role`: `HOMEBUYER`, `AGENT` or `BROKER`.

- **Sign-in and sign-up use Better Auth's client (Dec 5, #11).** The forms call `authClient.signIn.email` / `signUp.email` from `src/lib/auth-client.ts`, which post to `/api/auth`. Better Auth's docs say server-side `auth.api` calls "aren't affected by rate limiting", so Server Actions calling `auth.api` would bypass the A07 limit. The forms validate with the shared Zod schemas for inline errors, and a Better Auth `before` hook runs `signUpSchema` again on the server. Sign-out stays a Server Action (`auth.api.signOut` with the `nextCookies()` plugin).

**ADR-4: A Data Access Layer (DAL) checks every read and write.** All database access goes through `src/server/`. Each function gets the current user, checks role and ownership (for example, "this lead is assigned to this agent"), and returns only the fields the UI needs. Pages, components and Server Actions never call Prisma directly. `proxy.ts` only does fast redirects for signed-out users; it is never the real security check. This follows the Next.js "Data Security" guide.

**ADR-5: Business rules are pure functions in `src/lib/domain/`.** Lead scoring, the call list, routing, showing slots and overlap, and template rendering take plain data in and return plain data out, with no database, network or clock (callers pass `now`). This makes them easy to build with TDD, property-test with fast-check, and mutation-test with Stryker.

**ADR-6: Email goes through an adapter.** `sendEmail()` always writes the message to the `EmailMessage` table (the in-app outbox). If `RESEND_API_KEY` is set, it also sends through Resend. Without a verified domain, Resend's free tier only delivers to the account owner's address, so the outbox is how demos and graders see every email. Tests use the outbox only.

**ADR-7: Scheduled follow-ups run from Vercel Cron, plus a manual button.** Vercel Hobby cron jobs run at most once a day, so `/api/cron/follow-ups` runs daily and the broker has a "Send due emails now" button for demos. The job is idempotent: a unique `(enrollmentId, stepId)` record stops double sends. The route requires `CRON_SECRET`.

**ADR-8: Demo listings are generated once and committed.** About 80 fictional listings in `prisma/seed/listings.json` are loaded by `prisma/seed.ts`. People (agents, buyers, leads) come from `@faker-js/faker` with a fixed seed, so every run creates the same data. Photos are public placeholder or Unsplash URLs allowed in `next.config.ts` `images.remotePatterns`. No MLS data.

**ADR-9: No AI inside the app.** Any in-app model call would need a paid API key, so it is excluded to keep the project at $0. Claude Code is used for development, sub-agents and the AI PR review in CI, which run on the team's Claude subscription.

**ADR-10: One brokerage (single tenant).** No `organizationId` on every table. This keeps queries and authorization simple.

**ADR-11: Cache Components are on (`cacheComponents: true`).**

- Public listing data can use `"use cache"` with `cacheTag("listings")`.
- Anything that depends on the signed-in user (session, saved homes, leads) is read inside a `<Suspense>` boundary and is never placed in a shared cache.
- After a mutation, call `updateTag`, `revalidateTag` or `refresh` as the Next.js 16 caching docs describe.

**ADR-12: Local PostgreSQL in Docker, and Prisma's standard `pg` adapter (Nov 19).**

- `compose.yaml` runs PostgreSQL 18 (Neon's default version for new projects) on our own computers, with two databases: `closepath_dev` for `npm run dev` and `closepath_test` for integration tests. CI will start the same image as a service container, so tests run against the same database locally and in CI.
- Prisma uses `@prisma/adapter-pg` (node-postgres) everywhere. The Neon adapter (`@prisma/adapter-neon`) wraps Neon's serverless driver, which connects through Neon's own proxy and can't reach a plain PostgreSQL, so it would not work with Docker or CI. Neon also accepts standard connections, so in Vercel `DATABASE_URL` is Neon's pooled connection string. Only the URL changes between environments.
- **Why:** integration tests truncate and reseed tables again and again (F2-AC1 access checks, F5-AC5 double-booking). Locally that is faster, works offline, and doesn't use up Neon's free-tier compute. Docker Desktop is free for personal and education use, so the project still costs $0.
- **Without Docker:** a partner can point `.env.test` at a Neon branch named `test` instead. The code doesn't change.
- This narrows ADR-2: Neon is now for preview and production.

**ADR-13: Deploy with the Vercel Git integration; migrations run in the build (Dec 5, #12).**

- The Vercel project is linked to the GitHub repo. Every PR gets a preview deploy, and `main` is the production branch. No deploy token lives in GitHub secrets.
- `vercel.json` installs with `npm ci` and builds with `prisma migrate deploy && next build`. Each deploy migrates the database in its own environment's `DATABASE_URL` (Neon `preview` for previews, Neon `main` for production) before building. A failed migration fails the deploy, so the app never runs against an old schema.
- **Why not a GitHub Actions deploy:** it would need Vercel tokens as secrets and more workflow code, for no gain on the Hobby plan.
- **Trade-off:** all previews share the Neon `preview` branch, so a PR with a new migration changes the schema the other previews see. With two people and few migrations, that is acceptable.

**ADR-14: A static Content-Security-Policy, not a nonce-based one (Dec 5, #12).** Nonces need a fresh value on every request, which forces dynamic rendering and turns off Partial Prerendering (ADR-11). So the CSP is a fixed header that allows `'unsafe-inline'` scripts and styles. Details and the reasoning are in [security.md](security.md#security-headers).

**ADR-15: "Request info" creates or joins a lead, and F4 routing picks the agent (Dec 8, #14; routing wired in Dec 11, #18).** `createInquiry` in `src/server/leads.ts` assigns a new lead with `assignNewLeadAgent` (a matching rule, else round-robin; F4-AC3 to F4-AC5), inside the lead's transaction and after the duplicate check, so a repeat request never moves the round-robin cursor. With no active agent at all, the lead stays with the listing's agent. A repeat request from the same email within 24 hours, about any listing, is added to the existing lead (F1-AC9, the pure rule in `src/lib/domain/lead-merge.ts`), so it stays with that lead's agent. The confirmation is the same either way, so the page never reveals that an email has asked before.

- **Duplicates under load:** `createInquiry` runs in a transaction under a per-email advisory lock, so a burst of requests from one email makes one lead.
- **Known limitations (security review [#14](security-reviews/issue-14-request-info.md), accepted):** the email isn't verified. So anyone who knows the email of someone who asked in the last 24 hours can add a message to that person's lead, and a merge records the message but not the submitted name or phone (finding #1). `buyerId` links the homebuyer account with the same email (exact match), also unverified (#2). Today that feeds the score, and saving a home (F1-AC7) adds "Saved <address>" to the linked leads' timelines, once per lead and home (PR 2 review #2, [saved homes review](security-reviews/issue-14-saved-homes.md)). The fix is email verification, tracked as out-of-scope future work in [#57](https://github.com/NHazelJ/closepath/issues/57). **Before the lead page shows a buyer's saved homes or showings, link `buyerId` only for a verified account or from that buyer's own session.**

**ADR-16: The "Request info" form has its own per-IP rate limit, in our own table (Dec 8, #14).**

- **What:** 5 requests per 10 minutes per IP, a fixed window (`REQUEST_INFO_RATE_LIMIT` and the pure `decideRateLimit` in `src/lib/domain/rate-limit.ts`). `checkFormRateLimit` in `src/server/rate-limit.ts` keeps the counter in the `FormRateLimit` table, reading and saving it under a per-key advisory lock (`lockForTransaction` in `src/server/db.ts`), so simultaneous requests are counted one at a time. A refusal logs `form.rate_limited` with the form and IP, never what was sent. The Server Action checks it after Zod validation, so invalid submissions don't count. The IP is the first `x-forwarded-for` value, which Vercel's edge sets from the real connection.
- **Why not Better Auth's limiter:** it only sees requests to `/api/auth`, never a Server Action.
- **Why not Better Auth's `rateLimit` table:** its shape belongs to Better Auth and can change on an upgrade. Sharing it would hide a dependency on another library's storage, so we keep our own table.
- **Trade-off:** people behind one IP (a campus, an office, mobile carrier NAT) share a counter. The limit is loose on purpose: a real buyer sends one or two requests. We chose this over honeypots or a second per-device limit to keep it simple; a per-device cookie is easy to drop, so it adds little.
- **Known limitations (security review [#14](security-reviews/issue-14-request-info.md), accepted):** a client with an IPv6 range can rotate addresses (#4). Requests with no forwarded IP share one `"unknown"` counter (#4). Trusting the first `x-forwarded-for` value relies on Vercel overwriting that header, so it must change if another proxy goes in front (#5).
- **Later:** when F3 auto-replies can email any address from this form, add a limit per recipient email.

## Data model

The schema is `prisma/schema.prisma` (first migration: #10). The table below summarizes it.

```mermaid
erDiagram
  User ||--o| AgentProfile : "is (if agent)"
  User ||--o{ SavedListing : saves
  User ||--o{ Showing : "requests (buyer)"
  User ||--o{ Lead : "is the buyer of (optional)"
  User ||--o{ Session : ""
  User ||--o{ Account : ""
  AgentProfile ||--o{ Listing : "lists"
  AgentProfile ||--o{ Lead : "assigned"
  AgentProfile ||--o{ Showing : "hosts"
  Listing ||--o{ SavedListing : ""
  Listing ||--o{ Lead : "inquiry about"
  Listing ||--o{ Showing : ""
  Lead ||--o{ LeadActivity : timeline
  Lead ||--o{ FollowUpEnrollment : ""
  FollowUpPlan ||--o{ FollowUpStep : ""
  FollowUpPlan ||--o{ FollowUpEnrollment : ""
  FollowUpEnrollment ||--o{ FollowUpSend : "sent steps (unique)"
  Lead ||--o{ EmailMessage : outbox
  RoutingRule }o--|| AgentProfile : "assigns to"
```

| Model                                  | Key fields                                                                                                                                                                                                                              |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User`                                 | id, name, email, emailVerified, image?, role (`HOMEBUYER`, `AGENT`, `BROKER`)                                                                                                                                                           |
| `Session` / `Account` / `Verification` | Better Auth's core tables, in its shape (ADR-3). `Account.password` holds the hash for email sign-in                                                                                                                                    |
| `RateLimit`                            | key, count, lastRequest (epoch ms). Better Auth's sign-in and sign-up rate-limit counters, kept in the database so the limit holds across serverless instances (#11)                                                                    |
| `FormRateLimit`                        | key (`<form>:<ip>`), count, windowStart. Our own per-IP counters for app forms, starting with "Request info" (ADR-16, #14). Kept apart from Better Auth's `RateLimit`                                                                   |
| `AgentProfile`                         | userId, phone, active, lastAssignedAt (for round-robin)                                                                                                                                                                                 |
| `Listing`                              | address, city, zip, price (whole dollars, int), beds, baths (half steps), sqft, yearBuilt, propertyType (`HOUSE`, `CONDO`, `TOWNHOUSE`, `MULTI_FAMILY`), description, status (`ACTIVE`, `PENDING`, `SOLD`), photos[], listedAt, agentId |
| `Lead`                                 | name, email, phone?, status, source (`WEBSITE`, `MANUAL`), listingId?, agentId, buyerId? (the homebuyer account with the same email; scoring reads its saved homes and showings, F2-AC5), lastContactedAt?, unsubscribed                |
| `LeadActivity`                         | leadId, type, body?, authorId?, createdAt                                                                                                                                                                                               |
| `Showing`                              | listingId, buyerId, agentId, startsAt, endsAt (UTC), status (`REQUESTED`, `CONFIRMED`, `DECLINED`, `CANCELLED`)                                                                                                                         |
| `RoutingRule`                          | priority, cities[], minPrice?, maxPrice?, agentId                                                                                                                                                                                       |
| `FollowUpPlan` / `FollowUpStep`        | name / dayOffset, subject, body                                                                                                                                                                                                         |
| `FollowUpEnrollment` / `FollowUpSend`  | leadId, planId, enrolledAt, stoppedAt? / unique (enrollmentId, stepId)                                                                                                                                                                  |
| `EmailMessage`                         | to, subject, body, leadId?, provider (`outbox`, `resend`), sentAt                                                                                                                                                                       |

All timestamps are stored in UTC and shown in `America/Los_Angeles`.

## Folder layout

```
src/
  app/                      # routes only: pages, layouts, loading/error UI
    (public)/listings/      # F1 search + listing page
    (buyer)/saved/  (buyer)/showings/
    agent/                  # F2, F3 (agent role)
    broker/                 # F4 (broker role)
    api/auth/[...all]/      # Better Auth handler
    api/cron/follow-ups/    # F3 scheduled job
  components/
    ui/                     # shadcn/ui primitives (generated)
    <feature>/              # feature components
  lib/
    domain/                 # pure business rules (scoring, routing, slots, templates)
    validation/             # Zod schemas
    utils/
  server/                   # Data Access Layer + Server Actions ("server-only")
    auth.ts                 # getCurrentUser, requireRole
    actions/
  proxy.ts                  # optimistic auth redirects only
prisma/
  schema.prisma  seed.ts  seed/listings.json
e2e/                        # Playwright specs
docker/postgres/init/       # SQL run on the container's first start (creates closepath_test)
compose.yaml                # local PostgreSQL 18 (ADR-12)
```

## Environments and configuration

| Environment | App                                        | Database                                                                                                               | Notes                                                                   |
| ----------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Local       | `npm run dev`                              | Docker PostgreSQL, database `closepath_dev` (`docker compose up -d`)                                                   | `.env.local` (never committed)                                          |
| Test/CI     | Vitest, Playwright                         | Locally: `closepath_test` in the same Docker container. CI: a `postgres:18-alpine` service container in GitHub Actions | `.env.test` locally (never committed); values set in the workflow in CI |
| Preview     | Vercel preview per PR                      | Neon `preview` branch                                                                                                  | Vercel env vars (Preview scope); migrated by the build (ADR-13)         |
| Production  | `closepath-liard.vercel.app` (from `main`) | Neon `main` branch                                                                                                     | Vercel env vars (Production scope); migrated by the build (ADR-13)      |

Environment variables (`.env.example` lists them with placeholder values):

- `DATABASE_URL`
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- `CRON_SECRET`
- `RESEND_API_KEY` (optional)

In Vercel, each variable is set separately for the Preview and Production scopes, so previews never touch the production database. `BETTER_AUTH_URL` is the production URL in Production; how preview URLs are trusted is settled with sign-in (#11). `BETTER_AUTH_SECRET` and `CRON_SECRET` are random values of at least 32 bytes, different in each scope.

**Open question for the first deploy:** `prisma migrate deploy` reads the same `DATABASE_URL` as the app. Neon's pooled URL may not support migrations (Prisma takes an advisory lock). If the first preview build fails there, either set `DATABASE_URL` to Neon's direct URL (simplest, fine at demo traffic), or have `prisma.config.ts` read a separate `DIRECT_URL` for the CLI (coordinate with Parker, who owns the Prisma setup).
