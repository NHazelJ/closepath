---
name: standup
description: Async standups in Slack #standup. With no flag, starts a work session - reads your partner's latest standup, lists your open sprint issues as unblocked and blocked (marking the ones your partner has taken), lets you pick one, switches to its branch, interviews you, writes a plan, then drafts the standup for your review and posts it. "-u" posts an update for the issue you are already on, built from git and GitHub since your last standup. "-c <text>" posts <text> to #standup as an addendum. "-r" syncs your local standup markdown file from Slack now. Use when the user types /standup, /standup -u, /standup -c or /standup -r, or asks to start the day, update their standup, add a note to the standup channel, or refresh the standup file.
argument-hint: "[-u | -c <text> | -r]"
allowed-tools: Bash(gh issue list *), Bash(gh issue view *), Bash(gh pr list *), Bash(git status *), Bash(git log *), Bash(git diff *), Bash(git branch *), Bash(git fetch *), Bash(git switch *), Bash(git config *), Bash(node .claude/hooks/standup-sync.mjs), Read, Grep, Glob, AskUserQuestion, mcp__slack__slack_read_channel, mcp__slack__slack_read_user_profile, mcp__slack__slack_send_message
---

# /standup

Arguments: `$ARGUMENTS`

Pick the mode from the arguments, then follow only that mode's section:

| Arguments     | Mode                                                                             |
| ------------- | -------------------------------------------------------------------------------- |
| empty         | **Start a session**: steps 1 to 8 below. One per work session.                   |
| `-u`          | **Update**: the [-u section](#mode--u-update-the-standup-for-the-current-issue). |
| `-c <text>`   | **Addendum**: the [-c section](#mode--c-text-send-an-addendum).                  |
| `-r`          | **Read**: the [-r section](#mode--r-sync-the-standup-file-from-slack-now).       |
| anything else | Reply with the four usages above and stop.                                       |

**Shell rules for this repo.** `gh` only works when the command _starts_ with `gh` (the sandbox excludes `gh *`, and `gh` needs its config). So run every `gh` call as its own command: no `cd`, no `&&`, no pipes, no output redirects. Filter with `--json` and `--jq` instead.

**Slack rules (all modes).** Read the channel ID from `.claude/channel-id.md`. Only read from and send to that channel. `slack-guard.mjs` blocks any other channel: if it blocks a call, report it and stop; don't try another channel or tool. Every send replies with the message link.

**Reading standups from Slack (used by the start and update modes).**

- Who am I: `mcp__slack__slack_read_user_profile` with no `user_id`; note the user ID (`U...`).
- The channel: `mcp__slack__slack_read_channel` with the channel ID and `limit` 100. Each message starts with a header like `=== Message from <name> (<user ID>) at <time> ===`.
- A **standup** is a message containing `Completed last session:`. Anything else (an addendum from `-c`, a chat message) is not a standup, but read addenda posted after a standup as part of it.
- **Partner's latest standup:** the newest standup whose user ID is not mine, plus any addenda the partner posted after it.

## Start a session (no flag)

Follow the steps in order. Do not skip the review in step 8: nothing goes to Slack until the user picks "Send".

### 1. Who and which sprint

- Author: `git config user.name` and `git config user.email`. `pem2k`/Parker → `docs/standups/parker-standup.md`; `NHazelJ`/Najib → `docs/standups/najib-standup.md`.
- Current milestone: `gh issue list --state open --limit 100 --json milestone --jq '[.[].milestone.title] | unique'`. Use the earliest open sprint that still has open issues (sprint dates are in `docs/PRD.md` section 7; today's date decides when two look current).

### 2. Read the partner's latest standup

Read the channel as described in "Reading standups from Slack" and find the partner's latest standup. Note from it:

- **the issue they are working on** (the `#N` in their "Plans for today's session" line, plus any `#N` in a later addendum);
- **their blockers**, especially any that name one of the user's issues;
- **when it was sent**. If it is older than 3 days, say so: their plan may be stale.

If the partner has no standup in the channel yet, say so in one line and continue.

### 3. Group the issues: unblocked and blocked

1. Issues assigned to the user: `gh issue list --state open --milestone "<milestone>" --assignee @me --json number,title,labels,body`.
2. If none are assigned, use the milestone's **unassigned** issues instead (`--search "no:assignee"`) and say so in one line.
3. The open issues across all milestones are needed to judge blockers: `gh issue list --state open --limit 100 --json number,title`.
4. An issue is **blocked** when any of these is true:
   - its body says it depends on, is blocked by, needs, or comes after `#N`, and `#N` is still open (closed or merged means not a blocker);
   - its body names another piece of work in words ("the database issue", "after sign-in") that matches the title of a still-open issue;
   - it has a `blocked` label.
     Record the reason with each blocked issue, for example "needs #10 Database schema and seed data (open)".
5. Cross-check against the partner's standup from step 2:
   - **Taken:** the issue the partner is working on. Mark it "taken by <partner> (standup <date>)" and list it last, so both partners don't grab the same unassigned issue.
   - **Waiting on the partner:** a blocked issue whose blocker is the partner's issue. Add "<partner> is on #N now" to the reason.
   - **Intertwined:** an issue that touches the same feature, files or models as the partner's issue (same F-number, same tables in `docs/architecture.md`, or one builds what the other uses). Note it in one line, so the two of you can agree on who owns what.
   - **Partner blocked by the user:** if the partner's blockers name one of the user's issues, put that issue first and say why.
6. Show the groups (unblocked, blocked, taken), then ask with AskUserQuestion which issue to work on. List unblocked issues first. A blocked or taken issue can still be picked: a blocked issue's reason becomes the Blockers line, and a taken issue gets a warning in the plan.

### 4. What was completed last session

- Read the author's standup file; the `Sent at:` of the last block without a `Type: addendum` line is the previous standup. If the file has no standup block, use the last 3 days.
- Gather what happened since then: `git log --all --author="<git user.name>" --since="<date>" --oneline`, `gh issue list --state closed --search "closed:>=<YYYY-MM-DD>" --json number,title`, and `gh pr list --state merged --author @me --search "merged:>=<YYYY-MM-DD>" --json number,title`.
- Draft one or two sentences. The user confirms or edits it in step 8.

### 5. Branch

- `git status --short`. If there are uncommitted changes, ask before switching (commit first, keep working here, or stop). Never stash or discard on your own.
- Branch name per CLAUDE.md: `<type>/<issue#>-<short-kebab-name>`. Type from labels: `enhancement` or an `F*` label → `feat`, `bug` → `fix`, `testing` → `test`, `documentation` → `docs`, `infra` or `claude-code` → `chore`.
- If a local or remote branch for that issue already exists (`git branch -a --list "*/<issue#>-*"`), `git switch` to it. Otherwise `git fetch origin dev` and then `git switch -c <name> origin/dev`.

### 6. Interview

Read the whole issue (`gh issue view <n>`), the PRD acceptance criteria it cites, and the relevant parts of `docs/architecture.md`. Then interview the user with AskUserQuestion, at most 4 questions per round and usually 1 or 2 rounds. Ask only what would change the plan:

- **Specifics:** scope for this session, which ACs first, UI details the issue leaves open.
- **Ambiguities:** wording that allows two readings; edge cases the ACs don't settle.
- **Inconsistencies:** places where the issue, the PRD, the architecture, or the current code disagree. Quote both sides.
- **Overlap with the partner:** if step 3 found the issue taken or intertwined with the partner's, ask how to split it (for example, who owns a shared model or file) before planning.

Put your recommended option first in each question.

### 7. Plan

Write a short plan for the session: steps in order, the AC IDs each step covers, the tests to write first (red, then green, then refactor, per `docs/testing.md`), and the files you expect to touch. If the partner's plan touches any of the same files or features, list them under "Coordinate with <partner>". Show the plan to the user. The "Plans for today's session" line summarizes it in one or two sentences.

### 8. Draft, review, send

Draft the message in exactly this shape. Use plain text; Slack adds the sender and time.

```text
Completed last session: <step 4>

Plans for today's session: <step 7 summary, with the issue number>

Blockers: <"No blockers." or the reason recorded in step 3>
```

Show the exact message in a code block, then ask with AskUserQuestion: **Send** (recommended), **Edit** (the user says what to change; redraft and ask again), or **Cancel** (stop without posting).

On **Send**, call `mcp__slack__slack_send_message` with the channel ID and the message, exactly as approved, and reply with the link (see "Slack rules").

You don't need to update the standup file by hand. The background loop copies it from Slack within 20 minutes, and the commit hook syncs it before the next `git commit`.

Then start on the plan.

## Mode -u: update the standup for the current issue

For continuing an issue on a new day, or reporting a new blocker, without picking an issue or interviewing again. The message is built only from git and GitHub; the user does not type any of it.

1. **My last standup:** read the channel as described in "Reading standups from Slack" and take the newest standup with my user ID. Its time is the **since** point. If I have no standup in the channel, say so and suggest `/standup` with no flag instead; stop.
2. **The issue:** the `<issue#>` in the current branch name (`git branch --show-current`, pattern `<type>/<issue#>-...`). If the branch has no number, use the `#N` in the last standup's "Plans for today's session" line. If neither gives one issue, stop and say why; don't guess.
3. **Work since the last standup** (the since point, converted to `YYYY-MM-DD HH:MM` with its time zone):
   - commits: `git log --author="<git user.name>" --since="<since>" --oneline`;
   - what changed: `git diff --stat <oldest of those commits>^ HEAD` (skip if there are no commits), plus `git status --short` for uncommitted work;
   - GitHub: `gh issue view <n> --json state,body,labels` (acceptance-criteria checkboxes ticked, state), `gh pr list --state all --author @me --search "<n> updated:>=<YYYY-MM-DD>" --json number,title,state`.
4. **Blockers, re-checked now:** apply the blocker rules from step 3.4 of the start mode to issue `<n>`, as it is now. Also check the partner's latest standup: if their blockers name `<n>`, or they are now on the same issue, tell the user in the terminal (not in the message).
5. **Draft** in the same shape as a start-of-session standup, so the sync keeps it:

   ```text
   Completed last session: <commits, diffs and ticked ACs since the last standup, in one or two sentences; or "No new commits since the last standup." plus uncommitted work if any>

   Plans for today's session: Continue #<n>: <the unchecked acceptance criteria still open, in one or two sentences>

   Blockers: <"No blockers." or each blocker with its reason>
   ```

6. Show the exact message in a code block, then ask with AskUserQuestion: **Send** (recommended) or **Cancel**. There is no Edit: the content comes from git and GitHub. If something in it is wrong, the fix is in the repo or the issue; then run `/standup -u` again.
7. On **Send**, send it exactly as shown and reply with the link.

## Mode -c <text>: send an addendum

For a note after the standup, without opening Slack.

1. The text is everything after `-c`, trimmed. If it is empty, reply with `usage: /standup -c <text>` and stop.
2. Send the text exactly as given, in one message: no prefix, no rewording, no formatting changes. The user typed it, so there is no review step.
3. Reply with the message link.

An addendum has no `Completed last session:` line. The standup sync copies it into the standup file as its own block, with a `Type: addendum` line under `Sent at:`. Only messages posted after the author's first standup count as addenda; an earlier chat message stays in Slack only. The start and update modes read it as part of the standup before it.

## Mode -r: sync the standup file from Slack now

The same sync the background loop runs every 20 minutes and the commit hook runs before `git commit`, on demand. It reads #standup and merges the author's standups and addenda (addendum blocks carry `Type: addendum`) into their own file (`docs/standups/<author>-standup.md`). It never writes the partner's file, so the two of you never edit the same file; the partner's file arrives through git.

1. Note the file's state first: `git diff --stat -- <author file>`.
2. Run `node .claude/hooks/standup-sync.mjs` (no `--if-older-than`, so it always reads Slack). It can take up to about 2 minutes, because a headless session makes the Slack reads.
   - The headless session needs two hosts the Bash sandbox blocks by default: run the command with `allowed_domains` `api.anthropic.com` and `mcp.slack.com`. Other denied hosts in the sandbox report (telemetry, `mcp-proxy.anthropic.com`) don't matter.
   - Without those hosts the sync doesn't fail fast: it waits for its 150-second timeout and returns `spawnSync claude ETIMEDOUT`. If you see that, rerun with the hosts allowed; if `allowed_domains` isn't available in this session, rerun outside the sandbox and say why.
3. It prints one JSON line. Report by `status`:
   - `updated`: show the new blocks with `git diff -- <author file>`, and say the file is ready to commit (the commit hook would also stage it).
   - `unchanged`: the file already matches Slack. Give the `standups` and `addenda` counts.
   - `busy`: the background loop is syncing right now; say so, and suggest running `/standup -r` again in a minute.
   - `unknown-author`: the git identity matches neither partner; show `git config user.name` and `user.email`.
   - `error`: show the error and the last lines of `.claude/standup-loop/sync.log`. Don't edit the standup file by hand to make up for it.
