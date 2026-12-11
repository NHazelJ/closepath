# Security review of chore/sprint-1-cleanup-v2

Produced by the `security-reviewer` sub-agent (`.claude/agents/security-reviewer.md`, #33) on 2026-12-11, against `origin/dev...HEAD` on `chore/sprint-1-cleanup-v2` (head `aba96d4`, 12 commits, on top of dev with #56, #58 and #59). The findings and checks below summarize its output, with paths made repo-relative.

This branch redoes an earlier cleanup branch (never pushed) on the newer dev. That branch's review had one low finding, which is fixed here: `logEvent` accepts only flat values and sets `level` and `at` after the event's fields (`fix(log)` commit).

## Outcome (Parker and Claude)

| #   | Severity | Finding                                                 | Outcome                                                                                                                                                                      |
| --- | -------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | low      | This report still described the earlier branch          | **Fixed**: rewritten for this range                                                                                                                                          |
| 2   | low      | `visibleLeadsWhere` restated the F2-AC1 rule in the DAL | **Fixed** (red, then green): the rule is `visibleLeadScope` in `src/lib/domain/lead-access.ts`, beside `canAccessLead`, with a test that both agree for every kind of viewer |

---

**Verdict:** 2 findings: 0 critical, 0 high, 0 medium, 2 low

## Findings

| #   | Severity | OWASP | file:line                                                            | Problem                                                                                                                                                                                                                                                          | Suggested fix                                                                                                                            |
| --- | -------- | ----- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | low      | A09   | `docs/security-reviews/chore-sprint-1-cleanup.md`                    | The committed review record was from the earlier branch: it said the segment `error.tsx` files were removed and called the action wrapper `safely()`. On this branch they are `export { ErrorMessage as default }` re-exports, and the wrapper is `runAction`.   | Rewrite the review file for this range.                                                                                                  |
| 2   | low      | A01   | `src/server/leads.ts:84-88` vs `src/lib/domain/lead-access.ts:21-25` | `visibleLeadsWhere` restated the access rule instead of using `canAccessLead`, and the copies already differed: `canAccessLead` rejects `agentProfileId === ""`, `visibleLeadsWhere` didn't. Not exploitable (a `""` id matches no lead), but the two can drift. | Move the list rule next to `canAccessLead` with a unit test that both agree for BROKER, AGENT with and without a profile, and HOMEBUYER. |

## Mandatory checks

- **DAL authorization (A01): pass.**
  - `listLeads` calls `requireRole("AGENT", "BROKER")` first. Its filter is `{}` for the broker, `{ agentId }` for an agent with a profile, and none (an empty list) for anyone else, as before.
  - `getLeadDetail` and `authorizeLeadWrite` both go through `accessibleOrNull`, which calls `canAccessLead`, returns null for a missing lead and someone else's lead alike, and logs `auth.access_denied`.
  - No extra fields reach the page: `listLeads` returns explicit `LeadListItem` objects for the table and the call list, and `getLeadDetail` returns the same `LeadDetail` shape as before.
  - dev's newer paths are unaffected: `createInquiry` is unchanged, and broker reassignment and the saved-homes writes are outside this diff.
  - `signOut` is a `"use server"` action with no input. No page, component or action imports Prisma.
- **Server-side Zod (A05): pass.** The lead actions `safeParse` before the DAL, and `requestInfo` validates before the rate limit. `firstValue` only picks the first value of a repeated param, which still goes through the Zod schemas. The request-info limits are now exported constants the form also uses; their values are unchanged.
- **Injection sinks (A05): pass.** No `dangerouslySetInnerHTML`, `$queryRawUnsafe` or string-built SQL. Status-change text and filter warnings render as plain text.
- **Secrets (A02, A04): pass.** No keys or tokens; test fixtures use `example.test` addresses and 555 numbers.

## Other rows

- **A02:** every segment `error.tsx` re-exports `ErrorMessage`, which shows a fixed message and the digest, never the error message or stack. `security-headers.ts` only stopped exporting a type.
- **A03:** no dependency or lockfile changes.
- **A06:** the Request-info rate limit and the F1-AC9 merge (`MERGE_WINDOW_MS = DAY_MS`, still 24 hours, with the advisory lock) are unchanged. `changeLeadStatus` keeps its compare-and-set.
- **A07:** sign-in and sign-up still use Better Auth's rate-limited client; `AuthPage` still sends `redirectTo` through `safeRedirectPath`; `role` keeps `input: false`.
- **A08:** no CI, workflow, cron, `vercel.json` or `.claude/` changes.
- **A09:** `logEvent` takes flat values only and writes `level` and `at` last. `form.rate_limited` logs the form and a capped IP, never the body. Action failures log only `error.name`.
- **A10:** `runAction` turns any thrown error into a generic `{ ok: false, error }`, and auth failures still deny.

## Not reviewed

Vercel and GitHub settings, the `cn` package's source (added earlier, in #11), and files outside the diff (`src/server/broker.ts`, `src/server/routing.ts` and the saved-homes DAL were not read in full). The reviewer ran no tests.
