#!/usr/bin/env node
// PreToolUse(Bash) hook for the security-reviewer agent (declared in its frontmatter,
// so it only runs for that agent). Allows one read-only git command per call and
// denies every other Bash command, so "read-only" is enforced, not just prompted.
//
// Allowed: git diff | log | show | merge-base | ls-files | rev-parse | status | blame,
// with no shell chaining, pipes, redirects or substitution, and without the git
// options that write files or run external programs (--output, --ext-diff, -c).
// Unreadable hook input is denied (fail closed, A10).

import { readFileSync } from "node:fs";

const READ_ONLY_GIT =
  /^\s*git\s+(--no-pager\s+)?(diff|log|show|merge-base|ls-files|rev-parse|status|blame)(\s|$)/;
const SHELL_SYNTAX = /[;&|<>`\n]|\$\(/;
const UNSAFE_OPTION = /(^|\s)(--output|--ext-diff|-c\s|--exec-path|--git-dir)/;

let reason = null;
try {
  const { tool_input: input = {} } = JSON.parse(readFileSync(0, "utf8"));
  const command = String(input.command ?? "");
  if (
    !READ_ONLY_GIT.test(command) ||
    SHELL_SYNTAX.test(command) ||
    UNSAFE_OPTION.test(command)
  ) {
    reason =
      "Blocked: the security-reviewer may only run one read-only git command (diff, log, show, merge-base, ls-files, rev-parse, status, blame) per call, with no pipes, redirects or chaining. Use Read, Grep and Glob for files.";
  }
} catch {
  reason =
    "Blocked: the hook could not read the tool call, so it fails closed.";
}

if (reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    }),
  );
}
