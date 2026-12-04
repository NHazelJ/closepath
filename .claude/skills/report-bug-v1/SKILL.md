---
name: report-bug-v1
description: File one bug I found in ClosePath as a new GitHub issue. This is the original version, kept for reference. Use only when the user types /report-bug-v1.
allowed-tools: Read, AskUserQuestion, mcp__github__create_issue
---

# /report-bug-v1

Turn one bug report from the user into one GitHub issue in `NHazelJ/closepath`. Follow the steps in order.

**Rules for this version**

- Use the GitHub MCP tool `mcp__github__create_issue`. Never use `gh`.
- File exactly one issue per run.
- Do not search existing issues and do not add a label. (Those two checks are the v2 change.)
- Do not write or change product code. This skill only files the issue.

## 1. Get the bug

If the user has not already pasted it, ask for three things:

1. **What I did** (the steps).
2. **What I expected.**
3. **What actually happened.**

If one of the three is missing or unclear, ask one short follow-up question. Do not guess.

## 2. Draft the issue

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

## 3. Confirm

Show the full draft (title and body) to the user and ask with AskUserQuestion: **Create issue** / **Edit first** / **Cancel**.

- **Edit first:** apply the user's changes, show the draft again and ask again.
- **Cancel:** stop. Do not create anything.
- Only **Create issue** continues to step 4.

## 4. Create the issue

Call `mcp__github__create_issue` with:

- `owner`: `NHazelJ`
- `repo`: `closepath`
- `title` and `body`: the confirmed draft

Do not pass `labels` or `assignees`.

## 5. Reply

Reply with the new issue number and its URL, for example:

> Created issue #42: https://github.com/NHazelJ/closepath/issues/42

If the call fails, show the error message and stop. Do not retry with `gh`.
