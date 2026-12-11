# Security review of issue #18 (F4 broker dashboard, reassignment and routing)

Produced by the `security-reviewer` sub-agent (`.claude/agents/security-reviewer.md`, #33) in a Claude Code session on 2026-12-10, against `origin/dev...HEAD` on `feat/18-lead-routing` (head `01b632e`, before the follow-up fixes). The report below is its output, unedited except that absolute paths were made repo-relative.

**Follow-up (Najib and Claude):**

| #   | Status                                           | Where                                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Fixed in PR #56 (`49638b0` red, `7d58ff8` green) | `createInquiry` rate-limits per IP, runs the F1-AC9 duplicate check first, and calls `assignNewLeadAgent` as the last write before the lead insert. An int test shows a repeat request doesn't move `lastAssignedAt`.                                                      |
| 2   | Fixed in `025161b`                               | The reassignment transaction starts with a conditional write on the agent (`where: { active: true }`), which re-checks the flag at write time and locks the row until commit. A regression test deactivates the agent as the transaction starts; it failed before the fix. |
| 3   | Fixed in PR #56 (`49638b0` red, `7d58ff8` green) | `nameSchema` (sign-up and Request info) rejects line breaks and control characters. The name stays capped at 100 characters; F3 should still shorten it in email subjects.                                                                                                 |
| 4   | Fixed in `a5f804b`                               | New test: a homebuyer is refused on the rules page and on create, move and delete, and the rules are unchanged.                                                                                                                                                            |

---

## Security review: origin/dev...HEAD (feat/18-lead-routing, issue #18)

**Verdict:** 4 findings: 0 critical, 0 high, 1 medium, 3 low

I read every changed server file, action, page and broker/lead component in full, plus `src/server/auth.ts`, `src/server/leads.ts` (diff), `src/proxy.ts` and the schema rows for `RoutingRule`, `AgentProfile` and `EmailMessage`.

### Findings

| #   | Severity | OWASP        | file:line                                          | Problem                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Suggested fix                                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | -------- | ------------ | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | medium   | A06 / A08    | `src/server/routing.ts:198-235`                    | `assignNewLeadAgent` has no session check by design, and anonymous "Request info" (PR #56) will call it. Every call moves an agent's `lastAssignedAt` (line 228-231), and that row lock is held until the lead transaction commits. This branch has no rate limit or dedup in front of it, so once #56 lands, flooding the form would rotate the cursor, spread junk leads over every active agent, and serialize concurrent inquiries on agent-profile row locks, with up to 5 retries x 2 reads each. It can't be exploited from this branch alone, because nothing calls the function yet. | In PR #56: (a) rate-limit the inquiry action per IP (security.md A06 says the lead form is rate-limited); (b) run the F1-AC9 same-email-within-24h check **before** `assignNewLeadAgent`, so a duplicate adds an activity without moving the cursor; (c) call it as the last write before the lead insert, so the lock is held briefly. Add an int test showing that a duplicate inquiry doesn't change `lastAssignedAt`. |
| 2   | low      | A06 (F4-AC5) | `src/server/broker.ts:118-135`                     | `reassignLead` reads the target agent's `active` flag outside the transaction. The guarded `updateMany` (line 132-135) only re-checks the lead's current agent. If the agent is deactivated between the read and the write, the lead still goes to an inactive agent. Only the broker can trigger this, so it's a race and not an exploit.                                                                                                                                                                                                                                                    | Inside the `$transaction`, re-check the target, for example `tx.agentProfile.count({ where: { id: target.id, active: true } })`, and return `AGENT_INACTIVE` when it is 0. Or do the check inside one conditional write.                                                                                                                                                                                                  |
| 3   | low      | A05 / A06    | `src/lib/domain/lead-reassignment.ts:34,38`        | `leadName` comes from the public inquiry form, so an attacker controls it. It goes into the email subject and body as-is. Today this is plain text written only to the outbox, so nothing runs. Once Resend is wired in (F3), CR/LF in a subject is a header-injection or formatting risk. A long or phishing-style "name" (for example one containing a URL) also lands in an email to the agent that looks like it came from the broker.                                                                                                                                                    | In the inquiry Zod schema (#56), make the name single-line with no control characters (`/^[^\r\n\x00-\x1f]+$/`) and give it a short max length. In `reassignmentEmail`, also collapse whitespace and cut the name short before putting it in the subject.                                                                                                                                                                 |
| 4   | low      | A01 (tests)  | `src/server/__tests__/routing.int.test.ts:137,146` | The F4-AC1 routing write tests cover an agent and a signed-out visitor, but not a HOMEBUYER, for create, move and delete. `checkRole("BROKER")` does refuse them, but no test proves it. The broker tests do cover a homebuyer (`broker.int.test.ts:134`).                                                                                                                                                                                                                                                                                                                                    | Add a homebuyer case to the "can't create, move or delete a rule" test.                                                                                                                                                                                                                                                                                                                                                   |

### Mandatory checks

- **DAL authorization (A01): pass.**
  - Broker writes:
    - `reassignLead` (`broker.ts:103-105`) and `createRoutingRule`, `moveRoutingRule` and `deleteRoutingRule` (`routing.ts:107,137,174`) call `checkRole("BROKER")` first, before any read or write.
    - `checkRole` wraps `requireRole`, which logs the denial and fails closed. `authRefusal` rethrows unexpected errors.
    - The reads `getBrokerDashboard` and `getRoutingRules` use `requireRole("BROKER")`.
    - `getReassignTargets` returns null for anyone but the broker. `getCurrentUser` returns null on error, so it fails closed.
    - I found no path where a non-broker reaches a broker write.
  - `assignNewLeadAgent` is exported from a `server-only` module, not a `"use server"` file, so a client can't call it directly.
  - Client IDs (`leadId`, `agentId`, `ruleId`) are looked up again in the database. They are used only after the role check, and the broker owns all leads and rules.
  - Prisma imports exist only under `src/server/`.
  - `proxy.ts` only does the optimistic cookie redirect.
  - Client components get only what they need: `RoutingAgentOption` is `{id, name, active}`, `AgentOption` is `{id, name}`, and `ReassignPanel` gets `leadId`. No emails or full records reach the client. `BrokerDashboardView` is a server-rendered view of aggregates.
- **Server-side Zod (A05): pass.**
  - `reassign` uses `reassignLeadSchema`.
  - `createRule`, `moveRule` and `deleteRule` use `routingRuleSchema`, `moveRuleSchema` and `deleteRuleSchema`, which bound lengths, limit prices to digits only (max 9), limit the city count and length, check min ≤ max, and allow only the directions `up` and `down`.
  - The refactored lead actions still parse before calling the DAL.
  - Every action parses on the server before calling the DAL.
- **Injection sinks (A05): pass.** There is no `$queryRaw*`, `$executeRaw*`, `dangerouslySetInnerHTML`, `eval` or `new Function` anywhere in `src/`. All queries are Prisma builders. User text (cities, names, errors) is rendered as React text.
- **Secrets (A02, A04): pass.** The new code and tests contain no keys, tokens, passwords or real email addresses. `APP_URL` comes from the `BETTER_AUTH_URL` env var with a localhost fallback (`broker.ts:93`).

### Other rows checked

- **A02 Misconfiguration:** `src/app/broker/error.tsx` and `src/app/broker/routing/error.tsx` use the shared `ErrorMessage`, which shows the digest only. `runAction` logs `error.name` only and returns a generic message. No headers or config changed.
- **A03 Supply chain:** no `package.json` or lockfile changes.
- **A04 Cryptography:** not touched.
- **A06 Insecure design:**
  - Double reassignment: the guarded `updateMany` on `agentId` returns `CHANGED`, so two reassignments can't both log.
  - `moveRoutingRule` parks the rule at priority -1 inside one transaction. Real priorities are always ≥1 (`nextPriority` uses `max(0, …)+1`), and `priority` is `@unique`, so concurrent moves either wait on row locks or hit P2002, which is caught outside `$transaction` and mapped to `CHANGED`. I found no path that leaves -1 behind or produces duplicate priorities. Non-P2002 errors are rethrown, then `runAction` returns a generic failure.
  - Round-robin: the guarded `updateMany` on `lastAssignedAt` (including the `null` case) stops two concurrent leads from picking the same "least recent" agent. The 5th, unguarded attempt can only skew one assignment.
  - Rule-matched assignments also move the cursor. That's a fairness design choice, not a security issue.
  - See findings 1 and 2.
- **A07 Authentication:** no change to sign-in or sign-up. Broker pages send signed-out visitors to `signInUrlFor(returnTo)`, and `returnTo` is a fixed internal path (`broker-access-fallback.tsx:19`).
- **A08 Integrity:** reassignment, its timeline entry and its outbox email are written in one transaction (`broker.ts:130-160`). No CI, branch-protection or cron changes.
- **A09 Logging:** role denials are logged by `assertRole` through `checkRole` and `requireRole`, with user ID, role and resource, and no secrets. Unexpected action errors are logged by name only. Reassignments go into the lead timeline with `authorId`.
- **A10 Exceptional conditions:**
  - All new actions return typed `{ ok: false, error }` results through `runAction`, which catches everything and fails closed.
  - `brokerAccessFallback` rethrows errors it doesn't recognize to the error boundary.
  - Note: `runAction` would also swallow Next.js `redirect()` or `notFound()` control-flow errors if they were used inside it later. None are used today, and that case also fails closed.

### Not reviewed

- PR #56 (`createInquiry`), which will call `assignNewLeadAgent`. Its rate limiting, dedup order and name validation decide whether findings 1 and 3 become exploitable.
- Runtime config: Vercel env scopes for `BETTER_AUTH_URL` (preview reassignment emails may link to whichever URL is set) and branch-protection settings.
- I didn't run any tests. I read the int-test names, not the assertions in full.
- I only skimmed the pure domain files `broker-dashboard.ts` and `brokerage-time.ts`, and confirmed they use no clock, fetch or Prisma.
