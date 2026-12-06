# ClosePath

A free front-office app for a small real estate brokerage. Homebuyers search listings and request showings, agents work a scored lead list with automated follow-up, and the broker routes leads and watches team stats. CS6983 Project 3, by Najib ([NHazelJ](https://github.com/NHazelJ)) and Parker ([pem2k](https://github.com/pem2k)).

> **HW4 graders:** start at [`docs/hw4-submission.md`](docs/hw4-submission.md). It lists every rubric item with links to its evidence.

## Status

**Sprint 1** (Nov 18 to Dec 4), tracked on the [project board](https://github.com/users/NHazelJ/projects/2).

Built so far, test-first, as pure functions:

- F1 listing search: `src/lib/domain/listing-search.ts`
- F2 lead scoring and today's call list: `src/lib/domain/lead-scoring.ts`, `call-list.ts`

The database (#10) and sign-in with roles (#11) are in. Pages come next.

## Docs

| Doc                                  | What's in it                                                      |
| ------------------------------------ | ----------------------------------------------------------------- |
| [PRD](docs/PRD.md)                   | Roles, features F1 to F5, acceptance criteria, Definition of Done |
| [Architecture](docs/architecture.md) | Stack, ADRs, data model, environments                             |
| [Testing](docs/testing.md)           | TDD loop, commit convention, test pyramid                         |
| [Security](docs/security.md)         | OWASP Top 10:2025, security gates, Claude Code permissions        |
| [Design](docs/design/README.md)      | Wireframes for the dashboard, leads and listings                  |
| [CLAUDE.md](CLAUDE.md)               | How Claude Code works in this repo                                |

## Deployment

Vercel deploys from GitHub (ADR-13 in [architecture.md](docs/architecture.md)): every PR gets a preview, and `main` is production at `closepath.vercel.app`. The build runs `prisma migrate deploy && next build` (`vercel.json`), against Neon's `preview` branch for previews and `main` for production. Secrets live only in Vercel env vars.

## Getting started

Needs Node 24, plus Docker Desktop for the local database.

```bash
npm ci
npm run hooks:install  # pre-commit hook: Gitleaks, Prettier, ESLint (needs gitleaks: winget/brew install gitleaks)
docker compose up -d   # local PostgreSQL 18 (closepath_dev and closepath_test)
npm run dev            # http://localhost:3000
```

| Command                 | What it does                                                            |
| ----------------------- | ----------------------------------------------------------------------- |
| `npm test`              | Vitest, run once                                                        |
| `npm run test:coverage` | Tests with the 70% coverage thresholds                                  |
| `npm run lint`          | ESLint                                                                  |
| `npm run format`        | Prettier, rewrites files in place (`npm run format:check` only reports) |
| `npm run typecheck`     | `next typegen && tsc --noEmit`                                          |

Sign-in needs `BETTER_AUTH_SECRET` (a random string of at least 32 characters, for example from `openssl rand -base64 32`) and `BETTER_AUTH_URL` (`http://localhost:3000` locally) in `.env.local`. Load the demo data with `npm run db:migrate` and `npm run db:seed`, or `npx prisma migrate reset` to wipe and reseed.

## Demo accounts

**Test accounts only.** All of them are fictional seed data, and they share one demo password: **`closepath-demo`**.

| Role      | Email                                        | Notes                                                       |
| --------- | -------------------------------------------- | ----------------------------------------------------------- |
| Broker    | `broker@example.com`                         | Sees all leads, the dashboard and routing                   |
| Agent     | `agent1@example.com` to `agent4@example.com` | Active agents                                               |
| Agent     | `agent5@example.com`                         | Inactive: never receives new leads (F4-AC5)                 |
| Homebuyer | `buyer1@example.com` to `buyer8@example.com` | Buyers 1 to 5 also have a lead with the same email (F2-AC5) |

New homebuyers can also sign up at `/sign-up`. Agent and broker accounts only come from the seed.
