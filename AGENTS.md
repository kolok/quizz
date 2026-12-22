# AGENTS.md — Quizz

Guidance for AI agents (Claude Code, Cursor, CI) working in this repository.
Agent harness (delegation, git policy, skills, hooks): **[HARNESS.md](./HARNESS.md)**.

## What Quizz is

A **live quiz** web app: the host projects the game on a big screen, every player answers at the same
time on their own device, without an account. Hosts sign up to create quizzes (or copy public ones from
**Découvrir**), launch a live session (classic, team or accuracy mode, with options), and read the
report of each game afterwards.

## Stack

| Layer     | Choice                                                                                        |
| --------- | --------------------------------------------------------------------------------------------- |
| Framework | **Next.js 16** (App Router, Server Components, Server Actions, Turbopack) — see block below   |
| Realtime  | **Socket.IO** on a **custom server** (`server.ts`, run with `tsx`): Next.js + WebSockets      |
| Language  | TypeScript (strict), Node 22 (`.nvmrc`), **pnpm** (`packageManager` in `package.json`)        |
| Database  | PostgreSQL 17 (Docker, port `DB_PORT`, default 5432) + **Drizzle ORM** (`pg` driver)          |
| Auth      | Home-made: scrypt password hashes, random session token in an httpOnly cookie, sessions table |
| UI        | Tailwind CSS v4 (custom utilities in `globals.css`), French UI text hard-coded (no i18n)      |
| Tests     | Vitest (unit), Playwright (e2e: a full live game, host on desktop + player on a phone)        |
| Deploy    | Docker image on GHCR, deployed with **Kamal** on the Kimsufi server (`kolok/kimsufi-infra`)   |

## Commands (`make help` lists everything)

| Task                       | Command                                                                        |
| -------------------------- | ------------------------------------------------------------------------------ |
| First-time setup           | `make setup` (.env, pnpm install, db, migrations, seed)                        |
| Dev server (starts the db) | `make dev` → http://localhost:3000 (`demo@quizz.local` / `quizzdemo`)          |
| Full quality gate          | `make check` (= `pnpm verify`: typecheck + format check + lint + unit tests)   |
| Auto-fix format + lint     | `make fix`                                                                     |
| Unit tests                 | `make test` (or `pnpm exec vitest run tests/unit/<file>`)                      |
| E2E tests                  | `make e2e-install` once, then `make e2e` (`E2E_PORT=3000` reuses `make dev`)   |
| New migration              | edit `src/db/schema.ts`, then `make migrate-dev name=<name>`                   |
| Reset db (destructive)     | `make db-reset`                                                                |
| Production image           | `make docker-build`; run it locally with `make docker-up` / `make docker-down` |

CI (`.github/workflows/ci.yml`): `verify` (format, lint, typecheck, unit tests, audit) then `e2e` (Postgres 17,
migrations + drift check, Playwright). `release.yml` publishes `ghcr.io/<owner>/quizz` after a green CI on
`main` and asks `kolok/kimsufi-infra` to deploy it (`deploy-quizz` dispatch). Dependabot groups updates by stack.

Project skills (`agents/skills/`, exposed as `.claude/skills` and `.cursor/skills`): start with
`quizz-overview`, which indexes one skill per area.

## Layout

```
server.ts              custom HTTP server: Next.js handler + Socket.IO (path /socket.io)
src/
├── app/
│   ├── (site)/        pages with the header: home (PIN entry), login/register, discover, quizzes
│   │                  (list, detail, editor, live setup), reports
│   ├── live/[pin]/    host screen (projected), client component HostScreen
│   ├── play/          player app (phone), client component PlayerApp
│   ├── up/            health check (GET /up, pings the database) for kamal-proxy
│   └── actions/       Server Actions: auth.ts, quizzes.ts ("use server")
├── server/game.ts     game engine: in-memory games, phases, timers, scoring, persistence, socket events
├── db/                schema.ts (Drizzle), index.ts (pool singleton)
├── lib/               scoring, game-types (shared host/player types), themes, nicknames, auth(-core),
│                      quizzes (loaders), socket-client, sound (WebAudio), use-countdown
└── components/        ShapeIcon, Logo, QuizCard
drizzle/               SQL migrations (generated) — applied by scripts/migrate.ts
scripts/               migrate.ts, seed.ts, init-env.sh, wait-db.sh
tests/unit, tests/e2e
```

## Conventions (must follow)

- **Server is authoritative**: timers, answer times, correctness and points are computed in
  `src/server/game.ts`. Clients only receive snapshots (`HostState` / `PlayerState` in
  `src/lib/game-types.ts`) and never see the correct answer before the result phase.
- **Scoring** lives in `src/lib/scoring.ts` (pure, unit-tested): up to 1000 points, linear down to 500
  at the deadline, 1000 under 0.5 s; ×2 / ×0 for double / no points; accuracy mode ignores speed.
- **Auth**: pages call `requireUser()` / `getCurrentUser()` (`src/lib/auth.ts`); Server Actions call
  `getCurrentUser()` and filter by `ownerId` / `hostId`. Sockets read the same session cookie
  (`src/lib/auth-core.ts`). Players never need an account.
- **Data**: change `src/db/schema.ts`, then generate a migration (`make migrate-dev name=…`) and commit
  `drizzle/`. Never `drizzle-kit push` against a shared database. Games store a snapshot of the
  questions (`games.questions`) so reports survive quiz edits.
- **Single process**: running games live in memory. One container only; a deploy ends running games.
- **UI**: French text, mobile first for `/play` (check at 390px), answer colors/shapes from
  `SHAPES` / `SHAPE_COLORS`. Never name the commercial product this app is inspired by.
- **pnpm only** (no npm/yarn, no `package-lock.json`). Install-script allowlist in `pnpm-workspace.yaml`.
- Code and comments in **English**. Never commit `.env` or `.next/`.

## Troubleshooting

- `ECONNREFUSED` on 5432 → `make db-up` (check `DB_PORT` and `DATABASE_URL` in `.env`).
- Type errors on `PageProps` / `LayoutProps` → `rm -rf .next && pnpm exec next typegen`.
- Phones cannot join: open the host screen through the machine's LAN IP, not `localhost` (QR code and
  join URL use the host screen's origin).
- `Another next dev server is already running` in e2e → `E2E_PORT=3000 make e2e` to reuse it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
