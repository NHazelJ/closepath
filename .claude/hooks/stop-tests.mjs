#!/usr/bin/env node
// Stop hook (issue #32): run the unit tests before Claude Code ends a turn.
//
//   - Tests pass: exit 0 with no output, so the turn ends normally.
//   - Tests fail: print {"decision":"block","reason":...} with the end of the
//     test output, so Claude keeps working and fixes the code first.
//   - The latest commit is a TDD red commit (subject ends in "(red)"): skip
//     the run, because its tests are meant to fail until the green commit.
//   - stop_hook_active is true: Claude is already continuing because of this
//     hook, so let it stop. This is what stops the hook from looping forever.
//   - The hook input can't be read: let the turn end (a broken hook must not
//     trap the session), and say why on stderr.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MAX_REASON_CHARS = 4000;

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.stderr.write(
    "stop-tests: could not parse the hook input, skipping the test run.\n",
  );
  process.exit(0);
}

if (input.stop_hook_active === true) process.exit(0);

const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

// TDD red step (docs/testing.md): when the latest commit is a red commit
// (subject ends in "(red)"), its failing tests are expected, so let the turn end.
const head = spawnSync("git", ["log", "-1", "--format=%s"], {
  cwd: projectDir,
  encoding: "utf8",
});
if (head.status === 0 && /\(red\)\s*$/.test(head.stdout)) process.exit(0);

const result = spawnSync("npm test", {
  cwd: projectDir,
  encoding: "utf8",
  shell: true,
  env: { ...process.env, CI: "true", NO_COLOR: "1", FORCE_COLOR: "0" },
});

if (result.status === 0) process.exit(0);

const ANSI_PATTERN = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
const output =
  `${result.stdout ?? ""}${result.stderr ?? ""}${result.error ? String(result.error) : ""}`.replace(
    ANSI_PATTERN,
    "",
  );
const tail =
  output.length > MAX_REASON_CHARS
    ? `...${output.slice(-MAX_REASON_CHARS)}`
    : output;

process.stdout.write(
  JSON.stringify({
    decision: "block",
    reason: `stop-tests: \`npm test\` failed (exit ${result.status ?? "none"}). Fix the code (not the tests) so they pass, then finish.\n\n${tail}`,
  }),
);
process.exit(0);
