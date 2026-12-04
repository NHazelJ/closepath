#!/usr/bin/env node
// PreToolUse hook for Bash: keeps the current author's standup file in what we
// write to the repository.
//   - git commit: refreshes the file from Slack (unless synced in the last
//     5 minutes), then stages it if it changed, so it rides along in the commit.
//   - git push:   blocks the push while the standup file has uncommitted
//     changes, and says to commit it first.
// Only the author's own file is touched (docs/standups/<author>-standup.md), so
// the two partners never edit the same file. A failed Slack sync never blocks a
// commit; it is logged in .claude/standup-loop/sync.log.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { authorFile, sync } from "./standup-sync.mjs";

const PROJECT_DIR = process.env.CLAUDE_PROJECT_DIR || process.cwd();

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}
const command = String(input?.tool_input?.command ?? "");
const isCommit = /(^|[\s;&|(])git\s+(?:-C\s+\S+\s+)?commit\b/.test(command);
const isPush = /(^|[\s;&|(])git\s+(?:-C\s+\S+\s+)?push\b/.test(command);
if (!isCommit && !isPush) process.exit(0);

const file = authorFile();
if (!file) process.exit(0);

const git = (args) =>
  execFileSync("git", args, { cwd: PROJECT_DIR, encoding: "utf8" }).trim();
const dirty = () => {
  try {
    return git(["status", "--porcelain", "--", file]) !== "";
  } catch {
    return false;
  }
};

if (isCommit) {
  sync({ ifOlderThanSec: 300 });
  if (dirty()) {
    try {
      git(["add", "--", file]);
      process.stdout.write(
        JSON.stringify({
          hookSpecificOutput: {
            hookEventName: "PreToolUse",
            additionalContext: `standup-git-guard staged ${file} so the latest standups are in this commit.`,
          },
        }),
      );
    } catch {
      // staging failed (e.g. index lock); the push check below still catches it
    }
  }
  process.exit(0);
}

if (isPush && dirty()) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `standup-git-guard: ${file} has uncommitted standup updates. Commit it first (for example: git add ${file} && git commit -m "docs(standups): sync from Slack"), then push.`,
      },
    }),
  );
}
process.exit(0);
