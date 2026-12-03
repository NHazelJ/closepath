# /report-bug (v2): what changed from v1 and why

**Why:** v1 (`/report-bug-v1`) filed [issue #29](https://github.com/NHazelJ/closepath/issues/29) ("Home page still shows the Next.js starter instead of ClosePath") with no label, and it never looked for an existing issue first. Running it again with the same bug would have filed a second copy, and unlabeled bugs are hard to find on the project board.

**What changed:**

1. **Duplicate check first.** Before drafting, v2 searches the open issues with the GitHub MCP (`search_issues`, plus `list_issues` to catch different wording). If the same bug is already open, it creates nothing and replies with the existing issue URL. If it isn't sure, it asks.
2. **`bug` label.** A new issue is created with `labels: ["bug"]`, and the reply confirms the label.

**What stayed the same:** the issue template (title, steps to reproduce, expected result, actual result, one testable acceptance criterion), the confirmation step before creating, GitHub MCP only (no `gh`), and no product code.

**Command:** `/report-bug`. v1 is kept unchanged at `.claude/skills/report-bug-v1/` for reference.
