# CLAUDE.md

@AGENTS.md

Claude Code specifics:

- Harness: [HARNESS.md](./HARNESS.md) and [.claude/CLAUDE.md](./.claude/CLAUDE.md). Project skills are in
  `.claude/skills` (symlink to `agents/skills/`): start with `quizz-overview`, then load the skill of the area
  you touch.
- Hooks (`.claude/settings.json`): prettier + eslint --fix after each edit (ESLint errors come back to you),
  harness-sync reminders for structural files, git write commands refused, and `pnpm verify` must pass
  before you hand back (Stop hook). Use `make fix` for formatting failures.
- **Never run git/gh write commands** (no commit, push, add…). Skill `agents/skills/no-git-writes`.
- Any new visible feature ⇒ a Playwright scenario in `tests/e2e/`; run `make e2e` when UI flows changed.
