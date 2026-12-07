#!/usr/bin/env node
// PreToolUse hook: block tool calls that would READ a secret file.
//
// - Read, Grep and Glob: the path (or Glob pattern) names a secret file.
// - Bash and PowerShell: the command runs a reader (cat, grep, sed, node, cp, a `<`
//   redirect ...) AND names a secret file. Commands that only mention one, such as a
//   commit message or echo about ".env" handling, are allowed.
//
// Best-effort: a shell command can always be phrased past a list of readers. The
// hard limits are the deny rules and the OS sandbox in .claude/settings.json; this
// is an extra layer that also runs for subagents (the security-reviewer included).
// `.env.example` is allowed (CLAUDE.md: use it for placeholders). Unreadable hook
// input is denied (fail closed, A10).

import { readFileSync } from "node:fs";

const SECRET_FILE =
  /(^|[\s/\\"'=*<])(\.env(\.[\w.-]+)?|[\w-]+\.(pem|key|p12|pfx)|id_(rsa|dsa|ecdsa|ed25519)|\.npmrc|\.netrc|\.pgpass|\.git-credentials|credentials(\.json)?)(?=$|[\s/\\"';|&)*])/i;

// Programs that print, copy, send or load a file's contents, or a `<` redirect.
const READER =
  /(^|[\s|&;()`$])(cat|tac|bat|less|more|head|tail|nl|xxd|od|hexdump|strings|vi|vim|nano|emacs|grep|egrep|fgrep|rg|ag|awk|sed|cut|tr|tee|sort|uniq|diff|cmp|xargs|cp|mv|scp|rsync|dd|curl|wget|jq|yq|python3?|node|bun|deno|ruby|perl|php|sh|bash|zsh|base64|gpg|pbcopy|source|Get-Content|gc|type|Select-String|Copy-Item)(?=$|\s)|(^|[^<])<(?!<)/i;

function blockReason({ tool_name: tool, tool_input: input = {} }) {
  const shell = tool === "Bash" || tool === "PowerShell";
  const text = shell
    ? input.command
    : [
        input.file_path,
        input.path,
        tool === "Glob" ? input.pattern : input.glob,
      ]
        .filter(Boolean)
        .join(" ");
  if (typeof text !== "string") return null;
  // .env.example holds placeholders only.
  const checked = text.replace(/\.env\.example\b/gi, "");
  if (!SECRET_FILE.test(checked) || (shell && !READER.test(checked))) {
    return null;
  }
  return `Blocked by secret-guard: ${tool} would read a secret file (.env, keys, credentials). Use .env.example for placeholders.`;
}

let reason;
try {
  reason = blockReason(JSON.parse(readFileSync(0, "utf8")));
} catch {
  reason =
    "Blocked by secret-guard: the hook could not read the tool call, so it fails closed.";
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
