#!/usr/bin/env node
// PostToolUse hook (Edit | Write | MultiEdit), Claude Code.
// 1. Prettier --write + ESLint --fix on the edited file; remaining ESLint errors
//    are sent back to Claude (exit 2) so it fixes them right away.
// 2. Harness sync: when the file matches a trigger of agents/harness-manifest.json,
//    add a reminder to Claude's context (same logic as the Cursor hook
//    .cursor/hooks/harness-sync-check.py).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

let input = "";
for await (const chunk of process.stdin) input += chunk;
const payload = JSON.parse(input || "{}");
const file = payload?.tool_input?.file_path;
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
if (!file) process.exit(0);
const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join("/");
if (
  rel.startsWith("..") ||
  /^(node_modules|\.next|drizzle|test-results|playwright-report)\//.test(rel)
) {
  process.exit(0);
}

const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: "pipe", encoding: "utf8" });

// --- 1. Format + lint -------------------------------------------------------
if (/\.(ts|tsx|mts|mjs|js|json|md|css|ya?ml)$/.test(rel)) {
  try {
    run("pnpm", ["exec", "prettier", "--write", "--log-level", "warn", "--ignore-unknown", rel]);
  } catch {
    // Syntax errors surface through ESLint / tsc below and in the Stop hook.
  }
}
if (/\.(ts|tsx|mts|mjs)$/.test(rel)) {
  try {
    run("pnpm", ["exec", "eslint", "--fix", rel]);
  } catch (e) {
    process.stderr.write(`ESLint reports problems in ${rel}:\n${e.stdout || e.message}`);
    process.exit(2);
  }
}

// --- 2. Harness sync reminder -----------------------------------------------
const HARNESS = ["HARNESS.md", "agents/", ".claude/", ".cursor/"];
if (HARNESS.some((p) => rel === p || rel.startsWith(p))) process.exit(0);
const manifestPath = path.join(root, "agents", "harness-manifest.json");
if (!existsSync(manifestPath)) process.exit(0);
const { triggers = [] } = JSON.parse(readFileSync(manifestPath, "utf8"));
const matches = triggers.filter((t) => t.pattern && new RegExp(t.pattern).test(rel));
if (matches.length === 0) process.exit(0);

const lines = [`Harness sync (Quizz): ${rel} is a structural file.`];
for (const t of matches) {
  lines.push(`- Trigger '${t.id}': ${t.reason}`);
  for (const target of t.suggest_updates ?? []) lines.push(`  → review/update: ${target}`);
}
lines.push("Apply the harness-sync skill (agents/skills/harness-sync/SKILL.md) before finishing.");
process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: lines.join("\n") },
  }),
);
