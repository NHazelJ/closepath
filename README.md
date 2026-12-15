# ClosePath

For our AI Coding class (CS6983, Project 3), Najib ([NHazelJ](https://github.com/NHazelJ)) and Parker ([pem2k](https://github.com/pem2k)) built **ClosePath**, a free and open source (MIT) app for small real estate brokerages. Prospective homebuyers can search listed homes, save the listings they like, and request info on a property through a rate-limited form. Each request creates a scored lead on the brokerage side, and the lead is routed automatically to an agent for direct follow-up. Agents and the broker share a CRM where every lead carries a timeline of inquiries, contact attempts, notes and status changes. Agents see only the leads assigned to them; the broker can see, reassign and otherwise manage every lead.

**Try it:** <https://closepath-liard.vercel.app>

## How it's used

| Role                   | What they do                                                                                                                                                                                      | Where                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Visitor, homebuyer** | Search listings by city, price, beds, baths and type, and sort the results. Open a listing and send "Request info". With an account (sign up at `/sign-up`), save homes and see them on one page. | `/listings`, `/listings/[id]`, `/saved`      |
| **Agent**              | Start from today's call list (the highest-scored open leads not yet contacted today), then work each lead: read its timeline, add notes, log calls and change its status.                         | `/agent/leads`, `/agent/leads/[id]`          |
| **Broker**             | Watch team stats on the dashboard, set the routing rules that pick an agent for each new lead, and see and reassign every lead.                                                                   | `/broker`, `/broker/routing`, `/agent/leads` |

Sign in with a [demo account](#demo-accounts) (password `closepath-demo`) to try each role.

## Project 3 deliverables

| Deliverable                                                  | Where                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **GitHub repository** with the full `.claude/` configuration | This repo. [Skills](.claude/skills/) (`/standup`, `/report-bug`, each with its v1 kept), [hooks](.claude/hooks/) (registered in [`.claude/settings.json`](.claude/settings.json)), the [`security-reviewer` agent](.claude/agents/security-reviewer.md), and MCP servers (Slack and GitHub) in [`.mcp.json`](.mcp.json). See [Claude Code workflow](#claude-code-workflow)                                   |
| **Deployed application** (Vercel production)                 | <https://closepath-liard.vercel.app> (sign in with a [demo account](#demo-accounts))                                                                                                                                                                                                                                                                                                                         |
| **CI/CD pipeline** (GitHub Actions, all stages passing)      | [Actions](https://github.com/NHazelJ/closepath/actions): [`ci.yml`](.github/workflows/ci.yml) (lint and Prettier, type check, unit and integration tests with coverage, E2E with Playwright, `npm audit`, Gitleaks), [`codeql.yml`](.github/workflows/codeql.yml) and the AI review in [`claude-review.yml`](.github/workflows/claude-review.yml). Vercel deploys previews per PR and production from `main` |
| **Technical blog post**                                      | [The ClosePath development story](https://medium.com/@dfhvtkfv/the-closepath-development-story-49e30f977898) (Medium)                                                                                                                                                                                                                                                                                        |
| **Video demonstration**                                      | [ClosePath demo on YouTube](https://youtu.be/euN4hykTtQA)                                                                                                                                                                                                                                                                                                                                                    |
| **Individual reflections** (one per partner, 500 words)      | [Najib](docs/reflections/p3-najib.md) and [Parker](docs/reflections/project-3-reflection-parker.md)                                                                                                                                                                                                                                                                                                          |

Supporting evidence: [sprint notes](docs/sprints/), [standups](docs/standups/), [security reviews](docs/security-reviews/), [session logs](docs/session-logs/), and the [HW4 submission](docs/hw4-submission.md).

## Features

Tracked on the [project board](https://github.com/users/NHazelJ/projects/2), two sprints (Nov 18 to Dec 4, Dec 5 to Dec 14). Acceptance criteria are in the [PRD](docs/PRD.md).

| Feature                                                  | Who                     | Where                                   | Status                                                              |
| -------------------------------------------------------- | ----------------------- | --------------------------------------- | ------------------------------------------------------------------- |
| **F1** Listing search, saved homes and "Request info"    | Visitor, homebuyer      | `/listings`, `/listings/[id]`, `/saved` | Done                                                                |
| **F2** Lead CRM: lead list, call list, timeline, scoring | Agent (broker sees all) | `/agent/leads`, `/agent/leads/[id]`     | Done                                                                |
| **F4** Broker dashboard and lead routing                 | Broker                  | `/broker`, `/broker/routing`            | Done                                                                |
| **F3** Automated follow-up emails                        | Agent                   |                                         | Future work ([#17](https://github.com/NHazelJ/closepath/issues/17)) |
| **F5** Showing scheduler                                 | Homebuyer, agent        |                                         | Future work ([#19](https://github.com/NHazelJ/closepath/issues/19)) |

Business rules (search, scoring, call list, routing, lead merge, rate limit) are pure functions in `src/lib/domain/`, built test-first with a red, a green and a refactor commit per acceptance criterion.

## Architecture

```mermaid
flowchart LR
  subgraph Users
    V["Visitor / Homebuyer"]
    A["Agent"]
    B["Broker"]
  end

  subgraph Vercel["Vercel (Hobby)"]
    P["proxy.ts<br/>optimistic redirects only"]
    RSC["Server Components<br/>pages and layouts"]
    SA["Server Actions<br/>mutations"]
    AUTH["Route Handler<br/>/api/auth: Better Auth"]
    DAL["Data Access Layer<br/>src/server: session, role, ownership"]
    DOM["Domain logic<br/>src/lib/domain: pure functions"]
    EM["Email adapter<br/>src/server/email.ts"]
  end

  DB[("PostgreSQL 18<br/>Neon in the cloud, Docker locally<br/>via Prisma 7")]
  OUT[("Outbox table<br/>EmailMessage<br/>(In place for continued development)")]

  V --> P
  A --> P
  B --> P
  P --> RSC
  RSC --> DAL
  SA --> DAL
  AUTH --> DB
  DAL --> DOM
  DAL --> DB
  DAL --> EM
  EM --> OUT
```

- **Stack:** Next.js 16 (App Router, Cache Components), React 19, TypeScript strict, Tailwind CSS 4 + shadcn/ui, Prisma 7 with the `pg` adapter, Better Auth, Zod, Vitest, Playwright. Everything runs on free tiers.
- **Security:** every read and write goes through the DAL, which checks the session, the role and lead ownership. Mapped to the OWASP Top 10:2025 in [security.md](docs/security.md).
- **Decisions:** ADR-0 to ADR-16 in [architecture.md](docs/architecture.md).

## Docs

| Doc                                  | What's in it                                                      |
| ------------------------------------ | ----------------------------------------------------------------- |
| [PRD](docs/PRD.md)                   | Roles, features F1 to F5, acceptance criteria, Definition of Done |
| [Architecture](docs/architecture.md) | Stack, ADRs, data model, environments                             |
| [Testing](docs/testing.md)           | TDD loop, commit convention, test pyramid                         |
| [Security](docs/security.md)         | OWASP Top 10:2025, security gates, Claude Code permissions        |
| [Design](docs/design/README.md)      | Wireframes for the dashboard, leads and listings                  |
| [Sprints](docs/sprints/)             | Sprint plans and retrospectives                                   |
| [CLAUDE.md](CLAUDE.md)               | How Claude Code works in this repo                                |

## Getting started

Needs Node 24, plus Docker Desktop for the local database.

```bash
npm ci
npm run hooks:install  # pre-commit hook: Gitleaks, Prettier, ESLint (needs gitleaks: winget/brew install gitleaks)
docker compose up -d   # local PostgreSQL 18 (closepath_dev and closepath_test)
cp .env.example .env.local   # then fill in BETTER_AUTH_SECRET (see below)
npm run db:migrate     # create the tables in closepath_dev
npm run db:seed        # load the demo data
npm run dev            # http://localhost:3000
```

`BETTER_AUTH_SECRET` is a random string of at least 32 characters (for example from `openssl rand -base64 32`), and `BETTER_AUTH_URL` is `http://localhost:3000` locally. `npx prisma migrate reset` wipes and reseeds the dev database.

| Command                 | What it does                                                                     |
| ----------------------- | -------------------------------------------------------------------------------- |
| `npm test`              | Unit and component tests (Vitest), run once                                      |
| `npm run test:int`      | Integration tests against `closepath_test` (run `npm run db:test:migrate` first) |
| `npm run test:coverage` | Unit and integration tests with the 70% coverage thresholds                      |
| `npm run test:e2e`      | Playwright E2E against `next start` (run `npm run build` first)                  |
| `npm run lint`          | ESLint                                                                           |
| `npm run typecheck`     | `next typegen && tsc --noEmit`                                                   |
| `npm run format`        | Prettier, rewrites files in place (`npm run format:check` only reports)          |
| `npm run build`         | Production build                                                                 |

## Deployment

Vercel deploys from GitHub (ADR-13 in [architecture.md](docs/architecture.md)): every PR gets a preview, and `main` is production at <https://closepath-liard.vercel.app>. The build runs `prisma migrate deploy && next build` (`vercel.json`), against Neon's `preview` branch for previews and `main` for production. Secrets live only in Vercel env vars.

CI (`.github/workflows/`) runs lint and Prettier, the type check, tests with coverage against PostgreSQL, Playwright E2E, `npm audit`, Gitleaks and CodeQL on every PR, plus an advisory Claude C.L.E.A.R. review.

## Demo accounts

**Test accounts only.** All of them are fictional seed data, and they share one demo password: **`closepath-demo`**.

| Role      | Email                                        | Notes                                                       |
| --------- | -------------------------------------------- | ----------------------------------------------------------- |
| Broker    | `broker@example.com`                         | Sees all leads, the dashboard and routing                   |
| Agent     | `agent1@example.com` to `agent4@example.com` | Active agents                                               |
| Agent     | `agent5@example.com`                         | Inactive: never receives new leads (F4-AC5)                 |
| Homebuyer | `buyer1@example.com` to `buyer8@example.com` | Buyers 1 to 5 also have a lead with the same email (F2-AC5) |

New homebuyers can also sign up at `/sign-up`. Agent and broker accounts only come from the seed.

## Claude Code workflow

How the team builds with Claude Code; details in [CLAUDE.md](CLAUDE.md) and [context-management.md](docs/context-management.md).

| Piece             | What                                                                                                                                                                                                                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Skills**        | `/standup` (async standups in Slack) and `/report-bug` (files a GitHub issue). Each was iterated from v1 to v2 from real use; v1 is kept beside it.                                                                                                                                     |
| **Hooks**         | Secret guard and Slack channel guard (PreToolUse), standup sync (SessionStart/End), and a Stop hook that runs the tests when Claude ends a turn                                                                                                                                         |
| **MCP servers**   | Slack (standups) and GitHub (issues), in `.mcp.json`                                                                                                                                                                                                                                    |
| **Agents**        | `security-reviewer`: a read-only sub-agent that reviews a diff against the OWASP table; reports are in [docs/security-reviews/](docs/security-reviews/)                                                                                                                                 |
| **Permissions**   | `.claude/settings.json`: allow, ask and deny lists, see [security.md](docs/security.md#claude-code-permissions)                                                                                                                                                                         |
| **Parallel work** | Git worktrees with one Claude Code session each: two sub-agents built sign-in's back end and front end at once (PR #44), and Najib built F4 routing in its own worktree while Parker built F1 Request info and saved homes. See [parallel-development.md](docs/parallel-development.md) |

### Skill iteration: `/report-bug` v1 to v2

v1 ([`.claude/skills/report-bug-v1/`](.claude/skills/report-bug-v1/SKILL.md)) filed [issue #29](https://github.com/NHazelJ/closepath/issues/29) in real use, but with no label, and it never checked for an existing issue, so a second run with the same bug would have filed a duplicate. v2 ([`.claude/skills/report-bug/`](.claude/skills/report-bug/SKILL.md)) changes two things:

1. **Duplicate check first.** It searches the open issues with the GitHub MCP and, if the bug is already reported, creates nothing and returns the existing issue.
2. **`bug` label** on every new issue, so bugs show up on the board.

The template, the confirmation before creating, and the GitHub-MCP-only rule stayed the same. Write-up and evidence: [docs/hw5-najib/report-bug-v2.md](docs/hw5-najib/report-bug-v2.md).
