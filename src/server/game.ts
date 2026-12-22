import { randomInt, randomUUID } from "node:crypto";
import type { Server, Socket } from "socket.io";
import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { QuestionSnapshot } from "@/db/schema";
import { getUserFromToken, SESSION_COOKIE, type SessionUser } from "@/lib/auth-core";
import { computePoints } from "@/lib/scoring";
import { generateNickname } from "@/lib/nicknames";
import { THEMES } from "@/lib/themes";
import {
  DEFAULT_OPTIONS,
  SHAPES,
  type Ack,
  type GameOptions,
  type HostState,
  type JoinInfo,
  type Phase,
  type PlayerState,
  type RankedPlayer,
  type Shape,
} from "@/lib/game-types";

/** How long the question is shown alone before answers open. */
const INTRO_MS = 5000;
/** Extra discussion time before answers open, in team mode. */
const TEAM_TALK_MS = 5000;
/** A host that disconnects has this long to come back before the game is closed. */
const HOST_GRACE_MS = 10 * 60 * 1000;
/** A finished game stays available this long for the podium screen. */
const FINISHED_TTL_MS = 30 * 60 * 1000;
/** A player who leaves the lobby is removed after this delay. */
const LOBBY_DISCONNECT_MS = 30 * 1000;
const MAX_NICKNAME = 20;
const MAX_MEMBERS = 6;

type PlayerAnswer = { choice: number; timeMs: number; correct: boolean; points: number };

type Player = {
  id: string;
  token: string;
  nickname: string;
  members: string[];
  score: number;
  delta: number;
  socketId: string | null;
  answers: Map<number, PlayerAnswer>;
  persisted: boolean;
  removeTimer: NodeJS.Timeout | null;
};

class Game {
  readonly pin: string;
  gameId: string | null = null;
  hostSocketId: string | null = null;
  phase: Phase = "lobby";
  questionIndex = -1;
  phaseEndsAt = 0;
  phaseDurationMs = 0;
  questionOpenedAt = 0;
  timer: NodeJS.Timeout | null = null;
  closeTimer: NodeJS.Timeout | null = null;
  players = new Map<string, Player>();
  twoStepPattern: Shape[] | null;

  constructor(
    pin: string,
    readonly hostId: string,
    readonly quizId: string,
    readonly quizTitle: string,
    readonly questions: QuestionSnapshot[],
    readonly options: GameOptions,
  ) {
    this.pin = pin;
    this.twoStepPattern = options.twoStepJoin ? randomPattern() : null;
  }

  get currentQuestion(): QuestionSnapshot | null {
    return this.questions[this.questionIndex] ?? null;
  }

  ranking(): RankedPlayer[] {
    const sorted = [...this.players.values()].sort(
      (a, b) => b.score - a.score || a.nickname.localeCompare(b.nickname),
    );
    let lastScore = -1;
    let lastRank = 0;
    return sorted.map((p, i) => {
      const rank = p.score === lastScore ? lastRank : i + 1;
      lastScore = p.score;
      lastRank = rank;
      return {
        id: p.id,
        nickname: p.nickname,
        members: p.members,
        score: p.score,
        delta: p.delta,
        rank,
      };
    });
  }

  answeredCount(): number {
    let n = 0;
    for (const p of this.players.values()) if (p.answers.has(this.questionIndex)) n++;
    return n;
  }

  remainingMs(): number {
    if (this.phase !== "intro" && this.phase !== "question") return 0;
    return Math.max(0, this.phaseEndsAt - Date.now());
  }

  distribution(): number[] {
    const q = this.currentQuestion;
    if (!q) return [];
    const counts = q.choices.map(() => 0);
    for (const p of this.players.values()) {
      const a = p.answers.get(this.questionIndex);
      if (a && counts[a.choice] !== undefined) counts[a.choice]++;
    }
    return counts;
  }

  correctChoices(): number[] {
    const q = this.currentQuestion;
    if (!q) return [];
    return q.choices.flatMap((c, i) => (c.isCorrect ? [i] : []));
  }

  hostState(): HostState {
    const q = this.currentQuestion;
    const reveal = this.phase === "result" || this.phase === "leaderboard";
    const showQuestion = this.phase !== "lobby" && this.phase !== "podium";
    const ranking = this.ranking();
    return {
      pin: this.pin,
      gameId: this.gameId,
      quizId: this.quizId,
      quizTitle: this.quizTitle,
      options: this.options,
      phase: this.phase,
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        nickname: p.nickname,
        members: p.members,
        connected: p.socketId !== null,
      })),
      twoStepPattern:
        this.phase === "lobby" || this.phase === "intro" || this.phase === "question"
          ? this.twoStepPattern
          : null,
      questionIndex: this.questionIndex,
      totalQuestions: this.questions.length,
      question:
        q && showQuestion
          ? {
              text: q.text,
              timeLimit: q.timeLimit,
              points: q.points,
              choices: q.choices.map((c) =>
                reveal ? { text: c.text, isCorrect: c.isCorrect } : { text: c.text },
              ),
            }
          : null,
      remainingMs: this.remainingMs(),
      phaseDurationMs: this.phaseDurationMs,
      answeredCount: this.answeredCount(),
      distribution: reveal ? this.distribution() : null,
      leaderboard:
        this.phase === "leaderboard" || this.phase === "podium" ? ranking.slice(0, 5) : [],
      podium: this.phase === "podium" ? ranking.slice(0, 3) : [],
    };
  }

  playerState(p: Player, ranking = this.ranking()): PlayerState {
    const q = this.currentQuestion;
    const show = this.options.showQuestionOnDevices;
    const idx = ranking.findIndex((r) => r.id === p.id);
    const me = ranking[idx];
    const above = idx > 0 ? ranking[idx - 1] : null;
    const answer = p.answers.get(this.questionIndex);
    const inQuestion =
      this.phase === "intro" || this.phase === "question" || this.phase === "result";
    const reveal = this.phase === "result" || this.phase === "leaderboard";
    return {
      pin: this.pin,
      playerId: p.id,
      nickname: p.nickname,
      members: p.members,
      mode: this.options.mode,
      theme: this.options.theme,
      phase: this.phase,
      score: p.score,
      rank: me?.rank ?? 0,
      totalPlayers: ranking.length,
      questionIndex: this.questionIndex,
      totalQuestions: this.questions.length,
      question:
        q && inQuestion
          ? {
              text: show ? q.text : null,
              choices: q.choices.map((c) => (show ? c.text : null)),
              timeLimit: q.timeLimit,
              points: q.points,
            }
          : null,
      remainingMs: this.remainingMs(),
      phaseDurationMs: this.phaseDurationMs,
      answeredChoice: answer?.choice ?? null,
      result: reveal
        ? {
            answered: !!answer,
            correct: answer?.correct ?? false,
            points: answer?.points ?? 0,
            correctChoices: this.correctChoices(),
          }
        : null,
      behind:
        above && me && above.score > me.score
          ? { nickname: above.nickname, gap: above.score - me.score }
          : null,
    };
  }
}

function randomPattern(): Shape[] {
  const shapes = [...SHAPES];
  for (let i = shapes.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [shapes[i], shapes[j]] = [shapes[j], shapes[i]];
  }
  return shapes;
}

function parseCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

function sanitizeOptions(input: Partial<GameOptions> | undefined): GameOptions {
  const o = { ...DEFAULT_OPTIONS, ...(input ?? {}) };
  return {
    mode: o.mode === "team" || o.mode === "accuracy" ? o.mode : "classic",
    showQuestionOnDevices: !!o.showQuestionOnDevices,
    nicknameGenerator: !!o.nicknameGenerator,
    twoStepJoin: !!o.twoStepJoin,
    theme: o.theme in THEMES ? o.theme : "violet",
    music: !!o.music,
  };
}

function logError(context: string) {
  return (err: unknown) => console.error(`[quizz] ${context}:`, err);
}

type SocketData = {
  user: SessionUser | null;
  pin?: string;
  playerId?: string;
  role?: "host" | "player";
};

export function attachGameServer(io: Server) {
  const games = new Map<string, Game>();

  const newPin = () => {
    for (;;) {
      const pin = String(randomInt(100000, 1000000));
      if (!games.has(pin)) return pin;
    }
  };

  const sync = (game: Game) => {
    io.to(`host:${game.pin}`).emit("host:state", game.hostState());
    const ranking = game.ranking();
    for (const p of game.players.values()) {
      if (p.socketId) io.to(p.socketId).emit("player:state", game.playerState(p, ranking));
    }
  };

  const clearTimer = (game: Game) => {
    if (game.timer) clearTimeout(game.timer);
    game.timer = null;
  };

  const setPhase = (game: Game, phase: Phase, durationMs = 0, onEnd?: () => void) => {
    clearTimer(game);
    game.phase = phase;
    game.phaseDurationMs = durationMs;
    game.phaseEndsAt = Date.now() + durationMs;
    if (durationMs > 0 && onEnd) game.timer = setTimeout(onEnd, durationMs);
    sync(game);
  };

  const closeGame = (game: Game, reason: string) => {
    clearTimer(game);
    if (game.closeTimer) clearTimeout(game.closeTimer);
    for (const p of game.players.values()) if (p.removeTimer) clearTimeout(p.removeTimer);
    io.to(`players:${game.pin}`).emit("game:closed", { reason });
    io.to(`host:${game.pin}`).emit("game:closed", { reason });
    io.in(`players:${game.pin}`).socketsLeave(`players:${game.pin}`);
    io.in(`host:${game.pin}`).socketsLeave(`host:${game.pin}`);
    games.delete(game.pin);
    if (game.gameId && game.phase !== "podium") {
      db.update(schema.games)
        .set({ status: "abandoned", endedAt: new Date() })
        .where(eq(schema.games.id, game.gameId))
        .catch(logError("abandon game"));
    }
  };

  const persistPlayer = (game: Game, p: Player) => {
    if (!game.gameId || p.persisted) return Promise.resolve();
    p.persisted = true;
    return db
      .insert(schema.gamePlayers)
      .values({ id: p.id, gameId: game.gameId, nickname: p.nickname, members: p.members })
      .onConflictDoNothing()
      .then(() => undefined);
  };

  const openQuestion = (game: Game) => {
    game.questionOpenedAt = Date.now();
    const q = game.currentQuestion!;
    setPhase(game, "question", q.timeLimit * 1000, () => endQuestion(game));
  };

  const startQuestion = (game: Game, index: number) => {
    game.questionIndex = index;
    for (const p of game.players.values()) p.delta = 0;
    const duration = INTRO_MS + (game.options.mode === "team" ? TEAM_TALK_MS : 0);
    setPhase(game, "intro", duration, () => openQuestion(game));
  };

  const endQuestion = (game: Game) => {
    if (game.phase !== "question") return;
    const rows: (typeof schema.gameAnswers.$inferInsert)[] = [];
    for (const p of game.players.values()) {
      const a = p.answers.get(game.questionIndex);
      p.delta = a?.points ?? 0;
      p.score += p.delta;
      if (a && game.gameId) {
        rows.push({
          gameId: game.gameId,
          playerId: p.id,
          questionIndex: game.questionIndex,
          choiceIndex: a.choice,
          isCorrect: a.correct,
          timeMs: a.timeMs,
          points: a.points,
        });
      }
    }
    if (rows.length) {
      // Late joiners may not be inserted yet: make sure every player row exists first.
      Promise.all([...game.players.values()].map((p) => persistPlayer(game, p)))
        .then(() => db.insert(schema.gameAnswers).values(rows))
        .catch(logError("save answers"));
    }
    setPhase(game, "result");
  };

  const finishGame = (game: Game) => {
    setPhase(game, "podium");
    const gameId = game.gameId;
    if (gameId) {
      const ranking = game.ranking();
      (async () => {
        await Promise.all([...game.players.values()].map((p) => persistPlayer(game, p)));
        await db.transaction(async (tx) => {
          for (const r of ranking) {
            await tx
              .update(schema.gamePlayers)
              .set({ score: r.score, rank: r.rank })
              .where(eq(schema.gamePlayers.id, r.id));
          }
          await tx
            .update(schema.games)
            .set({ status: "finished", endedAt: new Date() })
            .where(eq(schema.games.id, gameId));
          await tx
            .update(schema.quizzes)
            .set({ playCount: sql`${schema.quizzes.playCount} + 1` })
            .where(eq(schema.quizzes.id, game.quizId));
        });
      })().catch(logError("finish game"));
    }
    if (game.closeTimer) clearTimeout(game.closeTimer);
    game.closeTimer = setTimeout(() => closeGame(game, "La partie est terminée."), FINISHED_TTL_MS);
  };

  const hostGame = (socket: Socket): Game | null => {
    const data = socket.data as SocketData;
    if (data.role !== "host" || !data.pin) return null;
    const game = games.get(data.pin);
    if (!game || game.hostId !== data.user?.id) return null;
    return game;
  };

  const playerOf = (socket: Socket): { game: Game; player: Player } | null => {
    const data = socket.data as SocketData;
    if (data.role !== "player" || !data.pin || !data.playerId) return null;
    const game = games.get(data.pin);
    const player = game?.players.get(data.playerId);
    if (!game || !player || player.socketId !== socket.id) return null;
    return { game, player };
  };

  const bindPlayer = (socket: Socket, game: Game, player: Player) => {
    if (player.removeTimer) clearTimeout(player.removeTimer);
    player.removeTimer = null;
    if (player.socketId && player.socketId !== socket.id) {
      io.to(player.socketId).emit("game:closed", { reason: "Connecté depuis un autre appareil." });
    }
    player.socketId = socket.id;
    Object.assign(socket.data as SocketData, {
      role: "player",
      pin: game.pin,
      playerId: player.id,
    });
    socket.join(`players:${game.pin}`);
  };

  io.use(async (socket, next) => {
    try {
      const token = parseCookie(socket.handshake.headers.cookie, SESSION_COOKIE);
      (socket.data as SocketData).user = await getUserFromToken(token);
      next();
    } catch (err) {
      logError("socket auth")(err);
      (socket.data as SocketData).user = null;
      next();
    }
  });

  io.on("connection", (socket) => {
    const data = socket.data as SocketData;

    /* ----------------------------- Host events ----------------------------- */

    socket.on(
      "host:create",
      async (
        payload: { quizId: string; options: Partial<GameOptions> },
        ack: (res: Ack<{ pin: string }>) => void,
      ) => {
        try {
          if (!data.user)
            return ack({ ok: false, error: "Connectez-vous pour animer une partie." });
          const quiz = await db.query.quizzes.findFirst({
            where: eq(schema.quizzes.id, payload.quizId),
            with: {
              questions: {
                orderBy: asc(schema.questions.position),
                with: { choices: { orderBy: asc(schema.choices.position) } },
              },
            },
          });
          if (!quiz || (!quiz.isPublic && quiz.ownerId !== data.user.id)) {
            return ack({ ok: false, error: "Quiz introuvable." });
          }
          if (quiz.questions.length === 0)
            return ack({ ok: false, error: "Ce quiz n'a aucune question." });
          const snapshot: QuestionSnapshot[] = quiz.questions.map((q) => ({
            text: q.text,
            timeLimit: q.timeLimit,
            points: q.points,
            choices: q.choices.map((c) => ({ text: c.text, isCorrect: c.isCorrect })),
          }));
          const pin = newPin();
          const game = new Game(
            pin,
            data.user.id,
            quiz.id,
            quiz.title,
            snapshot,
            sanitizeOptions(payload.options),
          );
          games.set(pin, game);
          // Closed automatically if the host never shows up on the live screen.
          game.closeTimer = setTimeout(
            () => closeGame(game, "L'animateur a quitté la partie."),
            HOST_GRACE_MS,
          );
          ack({ ok: true, pin });
        } catch (err) {
          logError("host:create")(err);
          ack({ ok: false, error: "Impossible de créer la partie." });
        }
      },
    );

    socket.on("host:attach", (payload: { pin: string }, ack: (res: Ack) => void) => {
      const game = games.get(String(payload?.pin ?? ""));
      if (!game) return ack({ ok: false, error: "Cette partie n'existe plus." });
      if (!data.user || game.hostId !== data.user.id)
        return ack({ ok: false, error: "Vous n'animez pas cette partie." });
      if (game.closeTimer && game.phase !== "podium") {
        clearTimeout(game.closeTimer);
        game.closeTimer = null;
      }
      game.hostSocketId = socket.id;
      Object.assign(data, { role: "host", pin: game.pin });
      socket.join(`host:${game.pin}`);
      ack({ ok: true });
      socket.emit("host:state", game.hostState());
    });

    socket.on("host:kick", (payload: { playerId: string }) => {
      const game = hostGame(socket);
      if (!game || game.phase !== "lobby") return;
      const player = game.players.get(payload?.playerId);
      if (!player) return;
      if (player.removeTimer) clearTimeout(player.removeTimer);
      game.players.delete(player.id);
      if (player.socketId) {
        io.to(player.socketId).emit("player:kicked");
        io.in(player.socketId).socketsLeave(`players:${game.pin}`);
      }
      sync(game);
    });

    socket.on("host:new-pattern", () => {
      const game = hostGame(socket);
      if (!game || !game.options.twoStepJoin) return;
      game.twoStepPattern = randomPattern();
      sync(game);
    });

    socket.on("host:start", async (ack?: (res: Ack) => void) => {
      const game = hostGame(socket);
      if (!game || game.phase !== "lobby") return ack?.({ ok: false, error: "Action impossible." });
      if (game.players.size === 0)
        return ack?.({ ok: false, error: "Attendez qu'au moins un joueur rejoigne." });
      try {
        const [row] = await db
          .insert(schema.games)
          .values({
            quizId: game.quizId,
            hostId: game.hostId,
            pin: game.pin,
            quizTitle: game.quizTitle,
            mode: game.options.mode,
            options: {
              showQuestionOnDevices: game.options.showQuestionOnDevices,
              nicknameGenerator: game.options.nicknameGenerator,
              twoStepJoin: game.options.twoStepJoin,
              theme: game.options.theme,
              music: game.options.music,
            },
            questions: game.questions,
          })
          .returning({ id: schema.games.id });
        game.gameId = row.id;
        await Promise.all([...game.players.values()].map((p) => persistPlayer(game, p)));
      } catch (err) {
        logError("host:start")(err);
        return ack?.({ ok: false, error: "Impossible d'enregistrer la partie." });
      }
      ack?.({ ok: true });
      startQuestion(game, 0);
    });

    socket.on("host:next", () => {
      const game = hostGame(socket);
      if (!game) return;
      switch (game.phase) {
        case "intro":
          openQuestion(game);
          break;
        case "question":
          endQuestion(game);
          break;
        case "result":
          if (game.questionIndex >= game.questions.length - 1) finishGame(game);
          else setPhase(game, "leaderboard");
          break;
        case "leaderboard":
          startQuestion(game, game.questionIndex + 1);
          break;
      }
    });

    socket.on("host:close", () => {
      const game = hostGame(socket);
      if (game) closeGame(game, "L'animateur a fermé la partie.");
    });

    /* ---------------------------- Player events ---------------------------- */

    socket.on(
      "player:check",
      (payload: { pin: string }, ack: (res: JoinInfo | { ok: false; error: string }) => void) => {
        const game = games.get(String(payload?.pin ?? "").trim());
        if (!game) return ack({ ok: false, error: "Aucune partie ne correspond à ce code PIN." });
        if (game.phase === "podium") return ack({ ok: false, error: "Cette partie est terminée." });
        ack({
          ok: true,
          twoStep: game.options.twoStepJoin,
          nicknameGenerator: game.options.nicknameGenerator,
          mode: game.options.mode,
          theme: game.options.theme,
        });
      },
    );

    socket.on(
      "player:join",
      (
        payload: { pin: string; nickname?: string; members?: string[]; pattern?: string[] },
        ack: (res: Ack<{ playerId: string; token: string }>) => void,
      ) => {
        const game = games.get(String(payload?.pin ?? "").trim());
        if (!game) return ack({ ok: false, error: "Aucune partie ne correspond à ce code PIN." });
        if (game.phase === "podium") return ack({ ok: false, error: "Cette partie est terminée." });

        if (game.twoStepPattern) {
          const pattern = Array.isArray(payload.pattern) ? payload.pattern : [];
          const valid =
            pattern.length === 4 && pattern.every((s, i) => s === game.twoStepPattern![i]);
          if (!valid) {
            // A wrong attempt changes the pattern, so guessing does not pay off.
            game.twoStepPattern = randomPattern();
            sync(game);
            return ack({
              ok: false,
              error: "Motif incorrect. Regardez le nouveau motif sur l'écran.",
            });
          }
        }

        const taken = new Set([...game.players.values()].map((p) => p.nickname.toLowerCase()));
        let nickname = String(payload.nickname ?? "")
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, MAX_NICKNAME);
        if (game.options.nicknameGenerator) {
          nickname = generateNickname(taken);
        } else {
          if (!nickname) return ack({ ok: false, error: "Choisissez un pseudo." });
          if (taken.has(nickname.toLowerCase()))
            return ack({ ok: false, error: "Ce pseudo est déjà pris." });
        }
        const members =
          game.options.mode === "team" && Array.isArray(payload.members)
            ? payload.members
                .map((m) => String(m).trim().slice(0, MAX_NICKNAME))
                .filter(Boolean)
                .slice(0, MAX_MEMBERS)
            : [];

        const player: Player = {
          id: randomUUID(),
          token: randomUUID(),
          nickname,
          members,
          score: 0,
          delta: 0,
          socketId: null,
          answers: new Map(),
          persisted: false,
          removeTimer: null,
        };
        game.players.set(player.id, player);
        bindPlayer(socket, game, player);
        persistPlayer(game, player).catch(logError("save player"));
        ack({ ok: true, playerId: player.id, token: player.token });
        sync(game);
      },
    );

    socket.on(
      "player:rejoin",
      (payload: { pin: string; playerId: string; token: string }, ack: (res: Ack) => void) => {
        const game = games.get(String(payload?.pin ?? ""));
        const player = game?.players.get(payload?.playerId);
        if (!game || !player || player.token !== payload.token) {
          return ack({ ok: false, error: "Session expirée." });
        }
        bindPlayer(socket, game, player);
        ack({ ok: true });
        sync(game);
      },
    );

    socket.on("player:answer", (payload: { choice: number }, ack?: (res: Ack) => void) => {
      const ctx = playerOf(socket);
      if (!ctx) return ack?.({ ok: false, error: "Vous n'êtes pas dans la partie." });
      const { game, player } = ctx;
      const q = game.currentQuestion;
      const choice = Number(payload?.choice);
      if (game.phase !== "question" || !q) return ack?.({ ok: false, error: "Trop tard !" });
      if (player.answers.has(game.questionIndex))
        return ack?.({ ok: false, error: "Réponse déjà envoyée." });
      if (!Number.isInteger(choice) || choice < 0 || choice >= q.choices.length) {
        return ack?.({ ok: false, error: "Réponse invalide." });
      }
      const timeMs = Date.now() - game.questionOpenedAt;
      const correct = q.choices[choice].isCorrect;
      const points = computePoints({
        correct,
        elapsedMs: timeMs,
        timeLimitS: q.timeLimit,
        points: q.points,
        mode: game.options.mode,
      });
      player.answers.set(game.questionIndex, { choice, timeMs, correct, points });
      ack?.({ ok: true });

      const connected = [...game.players.values()].filter((p) => p.socketId);
      if (connected.every((p) => p.answers.has(game.questionIndex))) endQuestion(game);
      else sync(game);
    });

    socket.on("player:leave", () => {
      const ctx = playerOf(socket);
      if (!ctx) return;
      const { game, player } = ctx;
      socket.leave(`players:${game.pin}`);
      player.socketId = null;
      if (game.phase === "lobby") game.players.delete(player.id);
      data.role = undefined;
      sync(game);
    });

    socket.on("disconnect", () => {
      if (data.role === "host" && data.pin) {
        const game = games.get(data.pin);
        if (game && game.hostSocketId === socket.id) {
          game.hostSocketId = null;
          if (game.phase !== "podium") {
            if (game.closeTimer) clearTimeout(game.closeTimer);
            game.closeTimer = setTimeout(
              () => closeGame(game, "L'animateur a quitté la partie."),
              HOST_GRACE_MS,
            );
          }
        }
      }
      if (data.role === "player" && data.pin && data.playerId) {
        const game = games.get(data.pin);
        const player = game?.players.get(data.playerId);
        if (!game || !player || player.socketId !== socket.id) return;
        player.socketId = null;
        if (game.phase === "lobby") {
          player.removeTimer = setTimeout(() => {
            if (player.socketId === null && game.phase === "lobby") {
              game.players.delete(player.id);
              sync(game);
            }
          }, LOBBY_DISCONNECT_MS);
        }
        // Everybody still connected has answered: no need to wait for the timer.
        if (game.phase === "question") {
          const connected = [...game.players.values()].filter((p) => p.socketId);
          if (connected.length > 0 && connected.every((p) => p.answers.has(game.questionIndex))) {
            endQuestion(game);
            return;
          }
        }
        sync(game);
      }
    });
  });

  // Mark games left "running" by a previous server process as abandoned.
  db.update(schema.games)
    .set({ status: "abandoned", endedAt: new Date() })
    .where(eq(schema.games.status, "running"))
    .catch(logError("cleanup stale games"));

  return { games };
}
