#!/usr/bin/env node
// Stop hook, Claude Code: `pnpm verify` (typecheck + format check + lint + unit
// tests) must pass before Claude hands back. On failure the output goes back to
// Claude (exit 2) so it fixes the problem.
//
// The run is skipped when the working tree is identical to the last green run
// (fingerprint of `git diff HEAD` + untracked files), so a turn that only
// answers a question costs nothing. Git is only read, never written.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

let input = "";
for await (const chunk of process.stdin) input += chunk;
const payload = JSON.parse(input || "{}");
// Claude is already fixing a failure reported by this hook: do not loop.
if (payload.stop_hook_active) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const cacheDir = path.join(root, "node_modules", ".cache", "quizz-harness");
const stampFile = path.join(cacheDir, "verify.sha");

function fingerprint() {
  const git = (args) =>
    spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 });
  const diff = git(["diff", "HEAD", "--no-ext-diff", "--binary"]);
  const untracked = git(["ls-files", "--others", "--exclude-standard", "-z"]);
  if (diff.status !== 0 || untracked.status !== 0) return null; // not a git checkout
  const hash = createHash("sha256").update(diff.stdout);
  for (const f of untracked.stdout.split("\0").filter(Boolean).sort()) {
    try {
      const s = statSync(path.join(root, f));
      hash.update(`${f}\0${s.size}\0${s.mtimeMs}\n`);
    } catch {
      hash.update(`${f}\0gone\n`);
    }
  }
  return hash.digest("hex");
}

const current = fingerprint();
let previous = null;
try {
  previous = readFileSync(stampFile, "utf8").trim();
} catch {}
if (current && current === previous) process.exit(0);

// pnpm if installed, else Corepack (bundled with Node 22) — same fallback as the Makefile.
let r = spawnSync("pnpm", ["-s", "verify"], { cwd: root, encoding: "utf8" });
if (r.error?.code === "ENOENT") {
  r = spawnSync("corepack", ["pnpm", "-s", "verify"], { cwd: root, encoding: "utf8" });
}
if (r.status !== 0) {
  const out = `${r.stdout ?? ""}\n${r.stderr ?? ""}`.trim().split("\n").slice(-60).join("\n");
  process.stderr.write(
    `pnpm verify failed — fix it before finishing (\`make fix\` handles formatting):\n${out}\n`,
  );
  process.exit(2);
}
if (current) {
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(stampFile, `${current}\n`);
}
