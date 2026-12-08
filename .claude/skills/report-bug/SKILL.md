---
name: report-bug
description: File one bug I found in ClosePath as a GitHub issue. Searches open issues first and returns the existing issue if the bug is already reported; otherwise drafts the issue, asks to confirm, and creates it with the bug label. Use when the user types /report-bug or asks to report or file a bug.
allowed-tools: Read, AskUserQuestion, mcp__github__search_issues, mcp__github__list_issues, mcp__github__create_issue
---

# /report-bug

Turn one bug report from the user into one GitHub issue in `NHazelJ/closepath`, unless the same bug is already open. Follow the steps in order.

**Rules**

- Use only the GitHub MCP tools listed above. Never use `gh`.
- At most one issue per run.
- Always search open issues before drafting a new one (step 2).
- Every new issue gets the `bug` label.
- Do not write or change product code. This skill only files the issue.

## 1. Get the bug

If the user has not already pasted it, ask for three things:

1. **What I did** (the steps).
2. **What I expected.**
3. **What actually happened.**

If one of the three is missing or unclear, ask one short follow-up question. Do not guess.

## 2. Search open issues for a duplicate

1. Pick 2 to 4 keywords from the bug: the page, route or file, and the wrong behavior (for example `home page Next.js starter`).
2. Call `mcp__github__search_issues` with `q`: `repo:NHazelJ/closepath is:issue is:open <keywords>`.
3. Because wording differs, also call `mcp__github__list_issues` with `owner: NHazelJ`, `repo: closepath`, `state: open`, `per_page: 100`, and read the titles and bodies.

An open issue is the **same bug** when it describes the same place (page, route, file or feature) and the same wrong behavior, even in other words. A related issue on the same page with a different problem is not a duplicate.

- **Same bug found:** do not draft or create anything. Reply with the existing issue and stop:
  > This bug is already open as issue #29: https://github.com/NHazelJ/closepath/issues/29
- **Not sure:** show the candidate issue (number, title, URL) and ask with AskUserQuestion: **Same bug, don't file** / **Different bug, file it**.
- **No match:** go to step 3.

## 3. Draft the issue

Write a draft with these parts:

- **Title:** short and specific, for example `Listings page crashes when min price is text`. No more than about 70 characters.
- **Body:**

```markdown
## Steps to reproduce

1. ...
2. ...

## Expected result

...

## Actual result

...

## Acceptance criterion

- [ ] <one testable statement, e.g. "Given min price `abc`, /listings renders results and shows a message that the filter was ignored.">
```

The acceptance criterion must be one statement that a test can check (a given input, an observable result). If the bug relates to a PRD criterion (such as `F1-AC5`), name that ID in the statement.

Keep the user's words for the steps and results. Remove personal emails, tokens or real names if the paste contains any.

## 4. Confirm

Show the full draft (title, body, and the label `bug`) and say that no open duplicate was found. Ask with AskUserQuestion: **Create issue** / **Edit first** / **Cancel**.

- **Edit first:** apply the user's changes, show the draft again and ask again.
- **Cancel:** stop. Do not create anything.
- Only **Create issue** continues to step 5.

## 5. Create the issue

Call `mcp__github__create_issue` with:

- `owner`: `NHazelJ`
- `repo`: `closepath`
- `title` and `body`: the confirmed draft
- `labels`: `["bug"]`

Do not pass `assignees`.

## 6. Reply

Reply with the new issue number, its URL, and the label, for example:

> Created issue #42 with the `bug` label: https://github.com/NHazelJ/closepath/issues/42

If the response shows no `bug` label, say so. If a call fails, show the error message and stop. Do not retry with `gh`.
