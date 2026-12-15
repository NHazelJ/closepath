# Parallel development with git worktrees

Project 3 asks for git worktrees and at least 2 features built in parallel, visible in the branch history. This page points to that evidence. Each worktree is its own folder and branch with its own Claude Code session, so parallel sessions never share a context or overwrite each other's files ([context-management.md](context-management.md), strategy 6).

## 1. Sign-in and roles: two sub-agents in two worktrees (#11, PR #44)

Parker first committed the shared interfaces as typed stubs (`38b2f79`) and the failing tests (`d88b954`, then `cd6f26c`, both red). Then two Claude Code sub-agents worked at the same time, each in its own worktree and branch, against those interfaces:

| Branch                   | What it built                                                                                                                                                                | Commits on Dec 5       |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `chore/11-auth-backend`  | Role access rules, protected paths and redirects, the Better Auth instance and route handler, DAL role checks, the sign-in, sign-up and sign-out actions, and demo passwords | 9, from 11:08 to 11:28 |
| `chore/11-auth-frontend` | Sign-in and sign-up Zod schemas, the form view, the sign-in and sign-up pages, and the header account area                                                                   | 5, from 11:19 to 11:27 |

The two branches have commits in the same minutes (11:19, 11:21 and 11:27). Both were merged back into `chore/11-sign-in-roles` at 11:57 (`b7e46f9` and `cf4ed11`) and shipped as PR #44. To see it:

```bash
git log --graph --oneline 3aedfc0^1..3aedfc0
```

```text
*   cf4ed11 Merge branch 'chore/11-auth-frontend' into chore/11-sign-in-roles
|\
| * 1e7ac6a feat(auth-ui): #11 site header with the account area
| * 6d81f1e feat(auth-ui): #11 sign-in and sign-up pages
| * fb81caa feat(auth-ui): #11 header account area with role links and sign-out (green)
| * 4cf504a feat(auth-ui): #11 sign-in and sign-up form view (green)
| * 0c186cb feat(auth-ui): #11 sign-in and sign-up Zod schemas (green)
* |   b7e46f9 Merge branch 'chore/11-auth-backend' into chore/11-sign-in-roles
|\ \
| |/
|/|
| * 661dfa4 feat(seed): #11 give every demo user a hashed demo password (green)
| * f8989a9 test(seed): #11 add failing test for the demo sign-ins (red)
| * c8965ad refactor(auth): #11 reuse postToAuthHandler in the test helper
| * a6f51d4 feat(auth): #11 sign-in, sign-up and sign-out Server Actions (green)
| * bc056a6 feat(auth): #11 DAL session reads and role checks that fail closed (green)
| * 550d9ea feat(auth): #11 Better Auth instance, route handler and security log (green)
| * bef6844 feat(auth): #11 redirect signed-out visitors on protected pages (green)
| * 4ce4a63 feat(auth): #11 protected paths and safe sign-in redirects (green)
| * 619f256 feat(auth): #11 decide access by role, failing closed (green)
|/
* cd6f26c test(auth): #11 trim the failing tests to the acceptance criteria (red)
```

- **Plan:** Parker's Dec 5 standup in [parker-standup.md](standups/parker-standup.md) describes the split before it happened.
- **Lesson:** on the first attempt, Claude handed off to the sub-agents without defining the interface between front end and back end, and added a translation module between them instead. Parker re-ran it with a narrower prompt that put the interfaces first ([Parker's reflection](reflections/project-3-reflection-parker.md), "Worktrees").

## 2. Two partners, two features at the same time

| Dates       | Najib                                                                                                                               | Parker                                                                     |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Dec 5 to 7  | #13 listings pages (PR #45, `feat/13-listings`, open Dec 5 to 7) and #12 deploy (PR #48, `chore/12-vercel-deploy`, open Dec 6 to 7) | #11 sign-in and roles (PR #44, `chore/11-sign-in-roles`, open Dec 5 to 6)  |
| Dec 8 to 11 | F4 lead routing and broker dashboard, #18 (PR #59, `feat/18-lead-routing`, open Dec 10 to 11), built in its own worktree            | F1 Request info and saved homes, #14 (PR #56 and PR #58, open Dec 9 to 11) |

For #18, Najib built F4 in a separate worktree folder next to the main checkout:

```text
$ git worktree list
.../closepath     843efce [docs/parallel-development]
.../closepath-18  2c57980 [feat/18-lead-routing]
```

Claude Code keeps sessions per folder, and three sessions ran in `closepath-18` on `feat/18-lead-routing` (Dec 10 and 11). The red, green and refactor commits for F4 (`34ec476` to `2c57980`, Dec 10) are on that branch. Najib's Dec 10 standup in Slack #standup: "Built #18 F4 lead routing and broker dashboard in a worktree, test-first (red, green, refactor), and opened PR #59."

The two features met in one place: after merging PR #59, Parker wired its `assignNewLeadAgent` into PR #56, so new Request-info leads are routed (ADR-15, commit `f725239`).

## How to start a worktree

```bash
git fetch origin
git worktree add ../closepath-<issue> -b feat/<issue>-<name> origin/dev
cd ../closepath-<issue>
npm ci
claude    # a new session with its own context
```

When the PR is merged, remove it with `git worktree remove ../closepath-<issue>`.
