#!/usr/bin/env bash
# Injects the harness context when a Cursor session starts.
set -euo pipefail

cat <<'JSON'
{
  "additional_context": "Quizz harness: read HARNESS.md and AGENTS.md at the project root, then the quizz-overview skill (index of per-area skills) (Next.js 16 + custom server with Socket.IO + Drizzle/PostgreSQL, deployed with Kamal). NEVER run git/gh write commands (no commit, push, add, rebase…) — read-only git only; the user commits (no-git-writes skill). Delegate simple/bounded work to faster models or subagents. Game rules, timers and scoring stay server-side (src/server/game.ts). Schema change ⇒ Drizzle migration (make migrate-dev). Finish with `make check` (= pnpm verify; `make fix` for formatting). After structural edits, apply harness-sync if the hook reminds you."
}
JSON
