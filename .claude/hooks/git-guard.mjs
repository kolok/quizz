#!/usr/bin/env node
// PreToolUse hook (Bash), Claude Code: refuse git/gh write commands anywhere in
// the command line (also inside `cd x && git commit …`, which the prefix-based
// `permissions.deny` rules of settings.json do not catch). Same list as the
// Cursor hook .cursor/hooks/git-no-write.sh. See HARNESS.md § Git.
let input = "";
for await (const chunk of process.stdin) input += chunk;
const command = JSON.parse(input || "{}")?.tool_input?.command ?? "";

const FORBIDDEN = [
  /\bgit\s+commit\b/,
  /\bgit\s+push\b/,
  /\bgit\s+add\b/,
  /\bgit\s+restore\s+--staged\b/,
  /\bgit\s+reset\b/,
  /\bgit\s+rebase\b/,
  /\bgit\s+merge\b/,
  /\bgit\s+cherry-pick\b/,
  /\bgit\s+revert\b/,
  /\bgit\s+am\b/,
  /\bgit\s+stash\s+(push|save|drop|clear|pop|apply)\b/,
  /\bgit\s+tag\s+(-a|-s|-m|[^-\s])/,
  /\bgit\s+branch\s+(-D|-d|-m|-M)\b/,
  /\bgit\s+checkout\s+-b\b/,
  /\bgit\s+switch\s+-c\b/,
  /\bgit\s+worktree\s+add\b/,
  /\bgit\s+submodule\s+(add|update|--init)\b/,
  /\bgh\s+pr\s+(create|merge|close|edit|comment|review)\b/,
  /\bgh\s+(repo|release)\s+create\b/,
];

const hit = FORBIDDEN.find((re) => re.test(command));
if (hit) {
  process.stderr.write(
    "HARNESS: git/gh write commands are forbidden for agents (no commit, push, add, rebase…). " +
      "Do not retry or work around it: give the user the commands to run themselves " +
      "(skill no-git-writes, HARNESS.md § Git).\n",
  );
  process.exit(2);
}
