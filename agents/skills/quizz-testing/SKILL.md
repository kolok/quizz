---
name: quizz-testing
description: >-
  Quizz verification and tests: pnpm verify / make check, Vitest unit tests, the Playwright live-game
  scenario (host on desktop + player on a phone), agent hooks and CI. Use before finishing any change, when
  adding tests or when CI fails.
---

# Quizz — Tests & verification

## Standard verification

```bash
make check       # = pnpm verify: typecheck + format:check + lint + vitest (what CI's verify job runs)
make fix         # prettier --write + eslint --fix
make e2e         # Playwright (db must be up and migrated; starts the custom server on :3100, or E2E_PORT)
make e2e-install # once: Chromium for Playwright
```

`E2E_PORT=3000 make e2e` reuses a running `make dev`; `E2E_PORT=3000` after `make docker-up` tests the
production image.

## Agent hooks (Claude Code, `.claude/settings.json`)

| Hook                     | Effect                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------- |
| `PreToolUse` Bash        | `git-guard.mjs`: refuses git/gh write commands                                          |
| `PostToolUse` Edit/Write | `post-edit.mjs`: prettier + eslint --fix on the file, harness-sync reminder             |
| `Stop`                   | `verify.mjs`: `pnpm verify` must pass (skipped if nothing changed since last green run) |

Husky `pre-commit` runs `lint-staged` (prettier + eslint --fix on staged files) for humans.

## Unit tests (Vitest, `tests/unit/`)

- Pure modules only: `scoring.test.ts` (reference table, multipliers, accuracy mode), `nicknames.test.ts`.
  `server-only` is stubbed (`vitest.config.mts`).
- Any change in `src/lib/scoring.ts` or another pure rule ⇒ a test.

## E2E (Playwright, `tests/e2e/`)

- `live-game.spec.ts`: sign up a host, create a one-question quiz, launch, a player joins on a Pixel 7
  context with the PIN, answers, result, podium, report.
- Locale `fr-FR`: select by role + **French** label. Helpers in `tests/e2e/helpers.ts` (`signUp`,
  `createQuiz`, `unique`). Each test creates its own host: the suite runs on a seeded database.
- New visible feature ⇒ a scenario (protocol changes: extend the live game).

## CI (`.github/workflows/ci.yml`)

`verify` (format-check, lint, typecheck, unit tests, `pnpm audit --audit-level high`) → `e2e` (Postgres 17,
`pnpm db:migrate`, drift check with `drizzle-kit generate`, Playwright; traces uploaded on failure).
`release.yml` publishes the image after a green CI on `main`.
