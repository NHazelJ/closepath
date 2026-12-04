#!/usr/bin/env node
// Background standup sync loop, tied to the Claude Code session.
//
//   SessionStart hook -> node standup-loop.mjs start
//     Starts one detached loop (if none is running) that calls standup-sync.mjs
//     right away and then every 20 minutes.
//   SessionEnd hook   -> node standup-loop.mjs stop
//     Stops the loop, unless the session only ran /clear (the session goes on).
//
// The loop also exits by itself when the Claude Code process that started it is
// gone, or after MAX_LIFETIME, so it can't outlive a crashed session for long.
// The headless sync session sets CLOSEPATH_STANDUP_CHILD=1, which makes both
// "start" and "stop" no-ops there: the child never starts a loop of its own, and
// its SessionEnd never stops the parent's loop.

import { spawn, execFileSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  appendFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const PROJECT_DIR =
  process.env.CLAUDE_PROJECT_DIR || join(dirname(SELF), "..", "..");
const STATE_DIR = join(PROJECT_DIR, ".claude", "standup-loop");
const PID_FILE = join(STATE_DIR, "loop.json");
const LOG = join(STATE_DIR, "sync.log");
const INTERVAL_MS = 20 * 60 * 1000;
const WATCH_MS = 30 * 1000;
const MAX_LIFETIME_MS = 16 * 60 * 60 * 1000;

mkdirSync(STATE_DIR, { recursive: true });
const log = (msg) =>
  appendFileSync(LOG, `${new Date().toISOString()} loop: ${msg}\n`);

function alive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === "EPERM";
  }
}

function readState() {
  try {
    return JSON.parse(readFileSync(PID_FILE, "utf8"));
  } catch {
    return null;
  }
}

function readStdin() {
  try {
    return JSON.parse(readFileSync(0, "utf8"));
  } catch {
    return {};
  }
}

// Walk up from this hook to the Claude Code process (hook -> shell -> claude).
function findClaudePid() {
  if (process.platform === "win32") return null;
  let pid = process.ppid;
  for (let i = 0; i < 4 && pid > 1; i++) {
    try {
      const [ppid, ...comm] = execFileSync(
        "ps",
        ["-o", "ppid=", "-o", "comm=", "-p", String(pid)],
        { encoding: "utf8" },
      )
        .trim()
        .split(/\s+/);
      if (/claude/i.test(comm.join(" "))) return pid;
      pid = Number(ppid);
    } catch {
      break;
    }
  }
  return process.ppid;
}

async function start() {
  if (process.env.CLOSEPATH_STANDUP_CHILD) return;
  readStdin();
  const state = readState();
  if (state && alive(state.pid)) return; // one loop per checkout
  const claudePid = findClaudePid();
  const child = spawn(process.execPath, [SELF, "run", String(claudePid ?? 0)], {
    cwd: PROJECT_DIR,
    detached: true,
    stdio: "ignore",
    env: { ...process.env, CLAUDE_PROJECT_DIR: PROJECT_DIR },
    windowsHide: true,
  });
  child.unref();
  writeFileSync(
    PID_FILE,
    JSON.stringify({
      pid: child.pid,
      claudePid,
      startedAt: new Date().toISOString(),
    }),
  );
  log(`started pid ${child.pid} for claude pid ${claudePid}`);
  console.log(
    "Standup sync loop is running: #standup -> your docs/standups file every 20 minutes.",
  );
}

function stop() {
  // The headless sync session ends after every sync; its SessionEnd must not
  // kill the loop that started it.
  if (process.env.CLOSEPATH_STANDUP_CHILD) return;
  const input = readStdin();
  if (input.reason === "clear") return;
  const state = readState();
  if (state && alive(state.pid)) {
    try {
      process.kill(state.pid);
    } catch {
      // already gone
    }
    log(`stopped pid ${state.pid} (${input.reason ?? "session end"})`);
  }
  rmSync(PID_FILE, { force: true });
}

async function run(claudePid) {
  const { sync } = await import("./standup-sync.mjs");
  const startedAt = Date.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const stillWanted = () => {
    const state = readState();
    if (!state || state.pid !== process.pid) return false;
    if (claudePid && !alive(claudePid)) return false;
    return Date.now() - startedAt < MAX_LIFETIME_MS;
  };
  await sleep(2000); // let "start" write the pid file
  while (stillWanted()) {
    const result = sync();
    if (result.status !== "updated" && result.status !== "unchanged")
      log(`sync ${result.status}${result.error ? `: ${result.error}` : ""}`);
    for (
      let waited = 0;
      waited < INTERVAL_MS && stillWanted();
      waited += WATCH_MS
    )
      await sleep(WATCH_MS);
  }
  const state = readState();
  if (state?.pid === process.pid) rmSync(PID_FILE, { force: true });
  log(`pid ${process.pid} exiting`);
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === "start") await start();
else if (cmd === "stop") stop();
else if (cmd === "run") await run(Number(arg) || null);
else {
  console.error("usage: standup-loop.mjs start|stop|run <claudePid>");
  process.exit(2);
}
