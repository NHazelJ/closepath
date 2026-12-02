---
name: standup-v1
description: Start a work session with an async standup. Lists your open issues in the current sprint milestone as unblocked and blocked, lets you pick one, switches to its branch, interviews you about the issue, writes a plan, then drafts the standup for your review and posts it to Slack #standup. Use when the user types /standup-v1 or /standup, or asks to start the day, write a standup, or pick the next issue.
allowed-tools: Bash(gh issue list *), Bash(gh issue view *), Bash(gh pr list *), Bash(git status *), Bash(git log *), Bash(git branch *), Bash(git fetch *), Bash(git switch *), Bash(git config *), Read, Grep, Glob, AskUserQuestion, mcp__slack__slack_read_channel, mcp__slack__slack_send_message
---

# /standup-v1

One standup per work session. Follow the steps in order. Do not skip the review in step 7: nothing goes to Slack until the user picks "Send".

**Shell rules for this repo.** `gh` only works when the command *starts* with `gh` (the sandbox excludes `gh *`, and `gh` needs its config). So run every `gh` call as its own command: no `cd`, no `&&`, no pipes. Filter with `--json` and `--jq` instead.

## 1. Who and which sprint

- Author: `git config user.name` and `git config user.email`. `pem2k`/Parker → `docs/standups/parker-standup.md`; `NHazelJ`/Najib → `docs/standups/najib-standup.md`.
- Current milestone: `gh issue list --state open --limit 100 --json milestone --jq '[.[].milestone.title] | unique'`. Use the earliest open sprint that still has open issues (sprint dates are in `docs/PRD.md` section 7; today's date decides when two look current).

## 2. Group the issues: unblocked and blocked

1. Issues assigned to the user: `gh issue list --state open --milestone "<milestone>" --assignee @me --json number,title,labels,body`.
2. If none are assigned, use the milestone's **unassigned** issues instead (`--search "no:assignee"`) and say so in one line.
3. The open issues across all milestones are needed to judge blockers: `gh issue list --state open --limit 100 --json number,title`.
4. An issue is **blocked** when any of these is true:
   - its body says it depends on, is blocked by, needs, or comes after `#N`, and `#N` is still open (closed or merged means not a blocker);
   - its body names another piece of work in words ("the database issue", "after sign-in") that matches the title of a still-open issue;
   - it has a `blocked` label.
   Record the reason with each blocked issue, for example "needs #10 Database schema and seed data (open)".
5. Show both groups, then ask with AskUserQuestion which issue to work on. List unblocked issues first. A blocked issue can still be picked; its reason becomes the Blockers line.

## 3. What was completed last session

- Read the author's standup file; the last block's `Sent at:` is the previous standup. If the file is empty, use the last 3 days.
- Gather what happened since then: `git log --all --author="<git user.name>" --since="<date>" --oneline`, `gh issue list --state closed --search "closed:>=<YYYY-MM-DD>" --json number,title`, and `gh pr list --state merged --author @me --search "merged:>=<YYYY-MM-DD>" --json number,title`.
- Draft one or two sentences. The user confirms or edits it in step 7.

## 4. Branch

- `git status --short`. If there are uncommitted changes, ask before switching (commit first, keep working here, or stop). Never stash or discard on your own.
- Branch name per CLAUDE.md: `<type>/<issue#>-<short-kebab-name>`. Type from labels: `enhancement` or an `F*` label → `feat`, `bug` → `fix`, `testing` → `test`, `documentation` → `docs`, `infra` or `claude-code` → `chore`.
- If a local or remote branch for that issue already exists (`git branch -a --list "*/<issue#>-*"`), `git switch` to it. Otherwise `git fetch origin dev` and then `git switch -c <name> origin/dev`.

## 5. Interview

Read the whole issue (`gh issue view <n>`), the PRD acceptance criteria it cites, and the relevant parts of `docs/architecture.md`. Then interview the user with AskUserQuestion, at most 4 questions per round and usually 1 or 2 rounds. Ask only what would change the plan:

- **Specifics:** scope for this session, which ACs first, UI details the issue leaves open.
- **Ambiguities:** wording that allows two readings; edge cases the ACs don't settle.
- **Inconsistencies:** places where the issue, the PRD, the architecture, or the current code disagree. Quote both sides.

Put your recommended option first in each question.

## 6. Plan

Write a short plan for the session: steps in order, the AC IDs each step covers, the tests to write first (red, then green, then refactor, per `docs/testing.md`), and the files you expect to touch. Show it to the user. The "Plans for today's session" line summarizes it in one or two sentences.

## 7. Draft, review, send

Draft the message in exactly this shape. Use plain text; Slack adds the sender and time.

```text
Completed last session: <step 3>

Plans for today's session: <step 6 summary, with the issue number>

Blockers: <"No blockers." or the reason recorded in step 2>
```

Show the exact message in a code block, then ask with AskUserQuestion: **Send** (recommended), **Edit** (the user says what to change; redraft and ask again), or **Cancel** (stop without posting).

On **Send**:
- Read the channel ID from `.claude/channel-id.md`.
- Call `mcp__slack__slack_send_message` with that `channel_id` and the message, exactly as approved.
- `slack-guard.mjs` blocks any other channel. If it blocks the send, report it and stop; don't try another channel or tool.
- Reply with the message link.

You don't need to update the standup file by hand. The background loop copies it from Slack within 20 minutes, and the commit hook syncs it before the next `git commit`.

Then start on the plan.
