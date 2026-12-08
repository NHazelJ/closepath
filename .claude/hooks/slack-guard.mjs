#!/usr/bin/env node
// PreToolUse hook for every Slack MCP tool (matcher: mcp__slack__.*).
//
// The only Slack channel Claude may touch in this repo is the standup channel,
// whose ID lives in .claude/channel-id.md (git-ignored, so the same hook works
// in any project in the workspace). The rules, decided here and not by the model:
//   - send, draft and schedule: only to that channel, otherwise deny. An allowed
//     send still goes through the normal permission prompt (or the skill's own
//     allowed-tools), so this hook never auto-approves a send.
//   - channel and thread reads: auto-approve for that channel, deny any other.
//   - tools that can expose other channels' content (message search, canvases,
//     files, lists, reactions elsewhere): deny.
//   - harmless lookups (find a channel or user, read a profile, emoji): no
//     decision, so the normal permission rules apply.
// Anything unexpected (bad input, missing ID file) fails closed with a deny.

import { readFileSync } from "node:fs";
import { join } from "node:path";

const SEND_TOOLS = new Set([
  "slack_send_message",
  "slack_send_message_draft",
  "slack_schedule_message",
]);
const READ_TOOLS = new Set(["slack_read_channel", "slack_read_thread"]);
const CHANNEL_SCOPED_OTHER = new Set([
  "slack_add_reaction",
  "slack_get_reactions",
]);
const PASS_THROUGH = new Set([
  "slack_search_channels",
  "slack_search_users",
  "slack_read_user_profile",
  "slack_search_emojis",
]);

function decide(decision, reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: decision,
        permissionDecisionReason: reason,
      },
    }),
  );
  process.exit(0);
}

function readAllowedChannel(projectDir) {
  const raw = readFileSync(
    join(projectDir, ".claude", "channel-id.md"),
    "utf8",
  );
  const match = raw.match(/\b[CGD][A-Z0-9]{8,}\b/);
  return match ? match[0] : null;
}

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  decide(
    "deny",
    "slack-guard: could not parse the hook input, so the Slack call is blocked.",
  );
}

const toolName = String(input.tool_name ?? "");
const tool = toolName.replace(/^mcp__slack__/, "");
const toolInput = input.tool_input ?? {};
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

if (PASS_THROUGH.has(tool)) process.exit(0);

let allowed;
try {
  allowed = readAllowedChannel(projectDir);
} catch {
  allowed = null;
}
if (!allowed) {
  decide(
    "deny",
    "slack-guard: .claude/channel-id.md is missing or has no channel ID, so Slack access is blocked. Put the #standup channel ID in that file.",
  );
}

const channel = String(toolInput.channel_id ?? toolInput.channel ?? "");

if (SEND_TOOLS.has(tool) || CHANNEL_SCOPED_OTHER.has(tool)) {
  if (channel === allowed) process.exit(0); // normal permission flow decides
  decide(
    "deny",
    `slack-guard: ${tool} is only allowed in the standup channel (${allowed}), not "${channel || "(none)"}".`,
  );
}

if (READ_TOOLS.has(tool)) {
  if (channel === allowed)
    decide(
      "allow",
      "slack-guard: reading the standup channel is pre-approved.",
    );
  decide(
    "deny",
    `slack-guard: reading is only allowed in the standup channel (${allowed}), not "${channel || "(none)"}".`,
  );
}

decide(
  "deny",
  `slack-guard: ${tool} could reach channels other than #standup, so it is blocked in this repo.`,
);
