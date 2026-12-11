# Security review of chore/sprint-1-cleanup

Produced by the `security-reviewer` sub-agent (`.claude/agents/security-reviewer.md`, #33) on 2026-12-11, against `origin/dev...HEAD` (head `405e04e`). The findings and checks below summarize its output, with paths made repo-relative.

**Follow-up (Parker and Claude):** finding #1 is fixed. `logEvent` now accepts only flat values (string, number, boolean, null), so a whole request body can't be logged, and it sets `level` and `at` after the event's fields, so an event can't overwrite them.

---

**Verdict:** 1 finding: 0 critical, 0 high, 0 medium, 1 low

## Findings

| #   | Severity | OWASP | file:line             | Problem                                                                                                                                                                                                                                                                                                                     | Suggested fix                                                                                  |
| --- | -------- | ----- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1   | low      | A09   | `src/server/log.ts:9` | `logEvent` accepts any `Record<string, unknown>` and spreads `...event` after `level` and `at`. A future caller could overwrite them, or log a whole request body or a password field. Today's callers are safe: `logSecurityEvent` uses the closed `SecurityEvent` type, and `leads.action_failed` logs only `error.name`. | Spread `...event` first, set `level` and `at` after it, and allow only flat values. **Fixed.** |

## Mandatory checks

- **DAL authorization (A01): pass.**
  - `visibleLeadsWhere` (`src/server/leads.ts`) gives the broker `{}`, an agent with a profile `{ agentId }`, and anyone else `null`, which returns an empty list. The old `agentId: viewer.agentProfileId ?? undefined` could become an empty filter; the new code can't.
  - `accessibleOrNull` guards `getLeadDetail` and `authorizeLeadWrite`. A missing lead and someone else's lead both return null ("not found"), and the denial is still logged as `auth.access_denied`.
  - `requireRole("AGENT", "BROKER")` still runs first.
  - `LEAD_SELECT` adds only `agentId` to the list query, and it stays on the server: `listLeads` returns explicit `LeadListItem` objects for the table and the call list, and `getLeadDetail` maps to the same `LeadDetail` shape as before.
  - No page, component or action imports Prisma. `signOut` moved to `src/server/actions/auth.ts` unchanged.
- **Server-side Zod (A05): pass.** The lead actions still `safeParse` before calling the DAL. `firstValue` only picks the first value of a repeated search param, which still goes through the Zod schemas. The sign-up `before` hook is unchanged.
- **Injection sinks (A05): pass.** No `$queryRawUnsafe`, `$executeRawUnsafe`, `dangerouslySetInnerHTML`, `eval` or string-built SQL. Timeline text and warnings render as plain text, and a new test checks that a non-status-change body is shown as stored.
- **Secrets (A02, A04): pass.** No keys or tokens. Test values in `src/server/test-utils/fixtures.ts` are placeholders.

## Other rows

- **A02:** `security-headers.ts` only stops exporting a type. Removing the `(auth)`, `listings` and `agent/leads` `error.tsx` files is safe: `src/app/error.tsx` and `global-error.tsx` catch those errors and show only the digest.
- **A03:** no dependency or lockfile changes.
- **A06:** `changeLeadStatus` still updates only when the status is unchanged, and logging a call still runs in a transaction.
- **A07:** sign-in and sign-up still go through the rate-limited Better Auth client; redirects still go through `safeRedirectPath`.
- **A08:** no CI, workflow, cron or `.claude/` changes.
- **A10:** `safely()` still returns typed `{ ok: false, error }` results, and auth failures still deny.

## Not reviewed

Vercel and GitHub settings, the `cn` package's source (added earlier, in #11), and the full seed and listing component files (only their diffs). The reviewer ran no tests.
