# Auto-memory recall (issue #32)

**Session:** Dec 3, 2026, a new Claude Code session on `feat/32-stop-hook` (no `--continue` or `--resume`).

Claude Code loaded the project's auto-memory index (`MEMORY.md` in `~/.claude/projects/<project>/memory/`) at startup, before the first prompt. It listed four memories from earlier sessions:

| Memory | What it says |
|---|---|
| Two sprints, minimal effort | Only Sprint 1 and Sprint 2; the least effort that still hits every HW4/P3 rubric point |
| Review before publishing | Let the user edit files and messages before any commit, push or PR |
| Issue split: Parker backend | The Dec 3 split of issues between the partners |
| HW5 /report-bug skill + GitHub MCP | Done and merged in PR #31 |

**How Claude used it in this session:** the prompt only asked to commit in small steps. Because of the "Review before publishing" memory, Claude showed the planned `.claude/settings.json` change and the commit messages and waited for an OK before committing. The prompt did not mention that rule.
