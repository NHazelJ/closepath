#!/usr/bin/env node
// Copies the current author's standups from Slack #standup into
// docs/standups/<author>-standup.md.
//
// A headless Haiku session (claude -p) makes the two Slack reads, because only
// Claude Code holds the Slack OAuth token. The model never writes the file: this
// script takes the raw tool results from the stream-json output, keeps the
// signed-in user's standup messages, and merges them into the file itself, so
// the text and format are deterministic.
//
// Usage:
//   node .claude/hooks/standup-sync.mjs                    sync now
//   node .claude/hooks/standup-sync.mjs --if-older-than=300  skip if synced in the last 300 s
//
// Used by standup-loop.mjs (every 20 minutes) and standup-git-guard.mjs (before
// a commit). The /standup-v1 skill relies on those two instead of syncing itself.

import { spawnSync, execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
  appendFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_DIR =
  process.env.CLAUDE_PROJECT_DIR ||
  join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const STATE_DIR = join(PROJECT_DIR, ".claude", "standup-loop");
const LOG = join(STATE_DIR, "sync.log");
const LAST_SYNC = join(STATE_DIR, "last-sync");
const LOCK = join(STATE_DIR, "sync.lock");
const CLAUDE_TIMEOUT_MS = 150_000;
const STANDUP_MARKER = /Completed last session:/i; // only standup-shaped messages

mkdirSync(STATE_DIR, { recursive: true });

function log(msg) {
  appendFileSync(LOG, `${new Date().toISOString()} ${msg}\n`);
}

function git(args) {
  try {
    return execFileSync("git", args, {
      cwd: PROJECT_DIR,
      encoding: "utf8",
    }).trim();
  } catch {
    return "";
  }
}

// Which partner's file? Decided by the local git identity.
export function authorFile() {
  const who = `${git(["config", "user.name"])} ${git(["config", "user.email"])}`;
  if (/pem2k|parker|mckillop/i.test(who))
    return "docs/standups/parker-standup.md";
  if (/nhazelj|najib/i.test(who)) return "docs/standups/najib-standup.md";
  return null;
}

function channelId() {
  const raw = readFileSync(
    join(PROJECT_DIR, ".claude", "channel-id.md"),
    "utf8",
  );
  const m = raw.match(/\b[CGD][A-Z0-9]{8,}\b/);
  if (!m) throw new Error(".claude/channel-id.md has no channel ID");
  return m[0];
}

function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === "EPERM";
  }
}

// The lock file holds the owner's PID. A lock whose owner died mid-sync (for
// example a loop killed at session end) or that is older than a sync can take
// is stale and is removed.
function acquireLock() {
  try {
    if (existsSync(LOCK)) {
      let owner = 0;
      try {
        owner = Number(readFileSync(LOCK, "utf8"));
      } catch {
        // not a readable file (e.g. a directory left by an older version)
      }
      const tooOld =
        Date.now() - statSync(LOCK).mtimeMs > CLAUDE_TIMEOUT_MS + 30_000;
      if (tooOld || !owner || !pidAlive(owner))
        rmSync(LOCK, { recursive: true, force: true });
    }
    writeFileSync(LOCK, String(process.pid), { flag: "wx" });
    return true;
  } catch {
    return false;
  }
}

function runHaiku(channel) {
  const prompt =
    "You are a data fetcher. Make exactly these two tool calls and nothing else. " +
    "1) mcp__slack__slack_read_user_profile with no user_id and response_format detailed. " +
    `2) mcp__slack__slack_read_channel with channel_id ${channel}, limit 100, response_format detailed. ` +
    "Then reply with the single word DONE.";
  const args = [
    "-p",
    prompt,
    "--model",
    "haiku",
    "--output-format",
    "stream-json",
    "--verbose",
    "--tools",
    "",
    "--allowedTools",
    "mcp__slack__slack_read_user_profile",
    "mcp__slack__slack_read_channel",
    "--no-session-persistence",
  ];
  const res = spawnSync("claude", args, {
    cwd: PROJECT_DIR,
    encoding: "utf8",
    timeout: CLAUDE_TIMEOUT_MS,
    env: { ...process.env, CLOSEPATH_STANDUP_CHILD: "1" },
    shell: process.platform === "win32",
    maxBuffer: 20 * 1024 * 1024,
  });
  if (res.error) throw res.error;
  return res.stdout ?? "";
}

// Map each tool result in the stream back to the tool that produced it.
function toolResults(stream) {
  const names = new Map();
  const results = {};
  for (const line of stream.split("\n")) {
    if (!line.trim().startsWith("{")) continue;
    let ev;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }
    const content = ev?.message?.content;
    if (!Array.isArray(content)) continue;
    for (const part of content) {
      if (part.type === "tool_use") names.set(part.id, part.name);
      if (part.type === "tool_result") {
        const text = Array.isArray(part.content)
          ? part.content
              .filter((c) => c.type === "text")
              .map((c) => c.text)
              .join("\n")
          : String(part.content ?? "");
        const name = (names.get(part.tool_use_id) ?? "").replace(
          /^mcp__slack__/,
          "",
        );
        if (part.is_error)
          throw new Error(`${name} failed: ${text.slice(0, 300)}`);
        results[name] = text;
      }
    }
  }
  return results;
}

function currentUserId(profileText) {
  const labelled = profileText.match(
    /(?:user[ _]?id|"id")\W{0,4}(U[A-Z0-9]{6,})/i,
  );
  const any = profileText.match(/\bU[A-Z0-9]{8,}\b/);
  const id = labelled?.[1] ?? any?.[0];
  if (!id) throw new Error("could not find the signed-in Slack user ID");
  return id;
}

// Parse slack_read_channel's text into messages.
export function parseMessages(channelText) {
  let body = channelText;
  try {
    const parsed = JSON.parse(channelText);
    if (typeof parsed.messages === "string") body = parsed.messages;
  } catch {
    // already plain text
  }
  const header =
    /^=== Message from (.+?)(?: <[^>]*>)? \(([UBW][A-Z0-9]+)\) at (.+?) ===\s*$/;
  const messages = [];
  let cur = null;
  for (const line of body.split("\n")) {
    const h = line.match(header);
    if (h) {
      cur = {
        sender: h[1].trim(),
        userId: h[2],
        sentAt: h[3].trim(),
        lines: [],
      };
      messages.push(cur);
      continue;
    }
    if (!cur || /^Message TS:/.test(line) || /^Channel: /.test(line)) continue;
    if (/^(Reactions|Thread|Replies|Reply count|Files?):/i.test(line)) continue;
    if (/^> ?\*Sent using\* /.test(line)) continue; // Slack's footer on app-sent messages
    cur.lines.push(line.replace(/^> ?/, ""));
  }
  return messages.map((m) => ({
    sender: m.sender,
    userId: m.userId,
    sentAt: m.sentAt,
    text: m.lines.join("\n").replace(/^\s+|\s+$/g, ""),
  }));
}

// My standups, plus my addenda: any other message of mine posted after my first
// standup (a chat message before any standup is not an addendum).
export function selectMine(messages, me) {
  const own = messages
    .filter((m) => m.userId === me)
    .sort((a, b) => a.sentAt.localeCompare(b.sentAt));
  const first = own.find((m) => STANDUP_MARKER.test(m.text));
  if (!first) return [];
  return own
    .filter((m) => m.text && m.sentAt.localeCompare(first.sentAt) >= 0)
    .map((m) => ({
      ...m,
      type: STANDUP_MARKER.test(m.text) ? "standup" : "addendum",
    }));
}

// The strict block format from docs/hw5-parker/slack-mcp-documentation.md.
// Addenda carry a "Type: addendum" line; standups have no Type line.
export function formatBlock({ sender, sentAt, text, type }) {
  const clean = text.replace(/^```(?:text)?\n?|\n?```$/g, "").trim();
  const typeLine = type === "addendum" ? "\nType: addendum" : "";
  return `Sender: ${sender}\nSent at: ${sentAt}${typeLine}\n\n\`\`\`text\n${clean}\n\`\`\``;
}

export function parseFile(content) {
  const blocks = [];
  const re =
    /Sender: (.*)\nSent at: (.*)\n(?:Type: (.*)\n)?\n```text\n([\s\S]*?)\n```/g;
  let m;
  while ((m = re.exec(content))) {
    blocks.push({
      sender: m[1],
      sentAt: m[2],
      type: m[3] === "addendum" ? "addendum" : "standup",
      text: m[4],
    });
  }
  return blocks;
}

export function mergeBlocks(existing, incoming) {
  const bySentAt = new Map();
  for (const b of [...existing, ...incoming]) bySentAt.set(b.sentAt, b);
  return [...bySentAt.values()].sort((a, b) =>
    a.sentAt.localeCompare(b.sentAt),
  );
}

export function sync({ ifOlderThanSec = 0 } = {}) {
  if (
    ifOlderThanSec > 0 &&
    existsSync(LAST_SYNC) &&
    (Date.now() - statSync(LAST_SYNC).mtimeMs) / 1000 < ifOlderThanSec
  ) {
    return { status: "fresh" };
  }
  const rel = authorFile();
  if (!rel) {
    log("skip: git identity matches neither partner");
    return { status: "unknown-author" };
  }
  if (!acquireLock()) return { status: "busy" };
  try {
    const results = toolResults(runHaiku(channelId()));
    if (!results.slack_read_channel || !results.slack_read_user_profile) {
      throw new Error(
        `headless session did not return both reads (got: ${Object.keys(results).join(", ") || "none"})`,
      );
    }
    const me = currentUserId(results.slack_read_user_profile);
    const mine = selectMine(parseMessages(results.slack_read_channel), me);
    const file = join(PROJECT_DIR, rel);
    const before = existsSync(file) ? readFileSync(file, "utf8") : "";
    const merged = mergeBlocks(parseFile(before), mine);
    const after = merged.map(formatBlock).join("\n\n"); // no newline at EOF
    if (after !== before) writeFileSync(file, after);
    writeFileSync(LAST_SYNC, new Date().toISOString());
    const standups = merged.filter((b) => b.type !== "addendum").length;
    const addenda = merged.length - standups;
    const inSlack = mine.filter((m) => m.type === "standup").length;
    log(
      `ok: ${rel}, ${inSlack} standup(s) and ${mine.length - inSlack} addend(a) in Slack, ` +
        `${standups} standup(s) and ${addenda} addend(a) in file${after !== before ? ", updated" : ""}`,
    );
    return {
      status: after !== before ? "updated" : "unchanged",
      file: rel,
      standups,
      addenda,
    };
  } catch (err) {
    log(`error: ${err.message}`);
    return { status: "error", error: err.message };
  } finally {
    rmSync(LOCK, { force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const flag = process.argv.find((a) => a.startsWith("--if-older-than="));
  const result = sync({
    ifOlderThanSec: flag ? Number(flag.split("=")[1]) : 0,
  });
  console.log(JSON.stringify(result));
  process.exit(result.status === "error" ? 1 : 0);
}
