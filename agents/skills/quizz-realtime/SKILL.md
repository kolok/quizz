---
name: quizz-realtime
description: >-
  Quizz live game engine: custom server with Socket.IO, in-memory games, phases and timers, socket events,
  host/player state snapshots, scoring, two-step join, persistence to the database, and the host/player
  screens. Use when touching src/server/game.ts, server.ts, game types, scoring, /live or /play.
---

# Quizz — Realtime game

## Process

`server.ts` creates one HTTP server: Next.js handler + Socket.IO (`path: /socket.io`,
`destroyUpgrade: false`; other upgrades go to `app.getUpgradeHandler()` for HMR). Run with `tsx`
(`pnpm dev`, and in the Docker image). Games live **in memory** (`Map<pin, Game>`): one process only.

## Phases (`Phase` in `src/lib/game-types.ts`)

`lobby` → (`host:start`) → `intro` (question alone, 5 s; +5 s team talk) → `question` (timer =
`timeLimit`) → `result` (when everyone connected answered, timer ends, or host skips) → `leaderboard` →
next `intro` … after the last `result`: `podium`. The host's `host:next` advances (and skips intro/question).

## Socket events

| Host (cookie session required)                              | Player (no account)                                                   |
| ----------------------------------------------------------- | --------------------------------------------------------------------- |
| `host:create {quizId, options}` → `{pin}`                   | `player:check {pin}` → `JoinInfo`                                     |
| `host:attach {pin}` (owner only)                            | `player:join {pin, nickname, members, pattern}` → `{playerId, token}` |
| `host:kick {playerId}` (lobby)                              | `player:rejoin {pin, playerId, token}` (sessionStorage)               |
| `host:start`, `host:next`, `host:close`, `host:new-pattern` | `player:answer {choice}`, `player:leave`                              |

Server → clients: `host:state` (`HostState`), `player:state` (`PlayerState`, per socket), `player:kicked`,
`game:closed`. Each change re-sends full snapshots (`sync()`), so reconnection is just a re-attach.

## Rules

- Answer time = server `Date.now() - questionOpenedAt`; points from `computePoints()` (`src/lib/scoring.ts`,
  unit-tested). Correct answers are sent only in `result`/`leaderboard`.
- Timers: clients get `remainingMs` (not absolute times) → `useCountdown(remainingMs, key)`.
- Two-step join: 4-shape pattern shown on the host screen; a wrong attempt regenerates it.
- Nickname generator replaces the typed nickname; nicknames unique (case-insensitive), ≤ 20 chars.
- Late join allowed (score 0); kicking only in the lobby; lobby players gone > 30 s are removed.
- Host away: game closed after 10 min; finished game kept 30 min for the podium.

## Persistence

`host:start` inserts `games` (with the questions snapshot) and `game_players`; each `result` inserts the
round's `game_answers`; `podium` writes scores/ranks, `status = finished`, increments `quizzes.play_count`.
Closing early marks `abandoned`; at boot, games left `running` are marked `abandoned`.

## Clients

`src/lib/socket-client.ts` (singleton `getSocket()`, `emitWithAck()`); `HostScreen.tsx` (one component per
phase, QR code via `qrcode`, sound via `src/lib/sound.ts`); `PlayerApp.tsx` (join steps, then one view per
phase). Changing the protocol ⇒ update both clients, `game-types.ts` and the e2e scenario.
