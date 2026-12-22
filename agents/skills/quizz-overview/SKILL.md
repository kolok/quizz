---
name: quizz-overview
description: >-
  Overview of the Quizz repo (live quiz app: host screen + players on their phones), quick start, stack and
  index of the project skills. Use at the start of any work on this repo or when product/architecture context
  is needed.
---

# Quizz — Overview

The host projects a game on a big screen; players join with a **PIN** (or QR code) on their phone, without an
account, and answer at the same time. Each answer has a color and a shape. After each question: correct
answer + vote distribution, then a leaderboard; at the end a podium of the top three, and a report saved in
the database. Modes: **classic**, **team** (one device per team, discussion time), **accuracy** (no speed
bonus). Options: questions on devices, nickname generator, two-step join (shape pattern), theme, music.

**Language:** code, comments, tests, agent docs in **English**; UI text in **French**, hard-coded.
Never name the commercial product this app is inspired by.

## Quick start

```bash
make setup   # .env, pnpm install, db (Docker), migrations, seed
make dev     # http://localhost:3000 — demo@quizz.local / quizzdemo
```

## Agent documentation

- `AGENTS.md` — stack, layout, commands, conventions (source of truth)
- `HARNESS.md` — delegation, git policy, hooks, end-of-task checklist
- `README.md` — setup, features, scoring, deployment

## Skills by area (`agents/skills/`, also `.claude/skills` and `.cursor/skills`)

| Skill            | Area                                                                      |
| ---------------- | ------------------------------------------------------------------------- |
| `quizz-nextjs`   | App Router pages, Server Actions, session auth, quiz loaders, editor      |
| `quizz-realtime` | Game engine (`src/server/game.ts`), socket protocol, phases, scoring      |
| `quizz-data`     | Drizzle schema, migrations, seed, game snapshots and reports              |
| `quizz-ui`       | Tailwind v4 utilities, answer shapes/colors, themes, sound, mobile player |
| `quizz-deploy`   | Docker image, GHCR release, Kamal deployment on the Kimsufi server        |
| `quizz-testing`  | `pnpm verify`, Vitest, Playwright live-game scenario, hooks, CI           |
| `delegate-tasks` | Choosing a lighter model / subagent for bounded work                      |
| `harness-sync`   | Updating the harness after structural changes                             |
| `no-git-writes`  | Git/gh read-only policy                                                   |

Load the skill that matches the task before implementing.

## Golden rules

1. Game rules, timers, answer times and points are computed **server-side** only.
2. Every Server Action checks the user and filters by owner (`ownerId` / `hostId`).
3. Schema change ⇒ Drizzle migration committed in `drizzle/` (never `drizzle-kit push` on shared data).
4. Mobile first for `/play`: it must work at 390px.
5. `pnpm verify` green before handing back (Stop hook); `make e2e` when a UI flow changed.
6. Never run git/gh write commands.
