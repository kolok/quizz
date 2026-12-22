import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const pointsTypeEnum = pgEnum("points_type", ["standard", "double", "none"]);
export const gameModeEnum = pgEnum("game_mode", ["classic", "team", "accuracy"]);
export const gameStatusEnum = pgEnum("game_status", ["running", "finished", "abandoned"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the session token
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const quizzes = pgTable(
  "quizzes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    isPublic: boolean("is_public").notNull().default(false),
    playCount: integer("play_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("quizzes_owner_idx").on(t.ownerId), index("quizzes_public_idx").on(t.isPublic)],
);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    text: text("text").notNull(),
    timeLimit: integer("time_limit").notNull().default(20),
    points: pointsTypeEnum("points").notNull().default("standard"),
  },
  (t) => [index("questions_quiz_idx").on(t.quizId)],
);

export const choices = pgTable(
  "choices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    text: text("text").notNull(),
    isCorrect: boolean("is_correct").notNull().default(false),
  },
  (t) => [index("choices_question_idx").on(t.questionId)],
);

/** Snapshot of the questions at the time the game was played (reports survive quiz edits). */
export type QuestionSnapshot = {
  text: string;
  timeLimit: number;
  points: "standard" | "double" | "none";
  choices: { text: string; isCorrect: boolean }[];
};

export type GameOptionsSnapshot = {
  showQuestionOnDevices: boolean;
  nicknameGenerator: boolean;
  twoStepJoin: boolean;
  theme: string;
  music: boolean;
};

export const games = pgTable(
  "games",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quizId: uuid("quiz_id").references(() => quizzes.id, { onDelete: "set null" }),
    hostId: uuid("host_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    pin: text("pin").notNull(),
    quizTitle: text("quiz_title").notNull(),
    mode: gameModeEnum("mode").notNull(),
    options: jsonb("options").$type<GameOptionsSnapshot>().notNull(),
    questions: jsonb("questions").$type<QuestionSnapshot[]>().notNull(),
    status: gameStatusEnum("status").notNull().default("running"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
  },
  (t) => [index("games_host_idx").on(t.hostId)],
);

export const gamePlayers = pgTable(
  "game_players",
  {
    id: uuid("id").primaryKey(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    nickname: text("nickname").notNull(),
    members: jsonb("members").$type<string[]>().notNull().default([]),
    score: integer("score").notNull().default(0),
    rank: integer("rank"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("game_players_game_idx").on(t.gameId)],
);

export const gameAnswers = pgTable(
  "game_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    playerId: uuid("player_id")
      .notNull()
      .references(() => gamePlayers.id, { onDelete: "cascade" }),
    questionIndex: integer("question_index").notNull(),
    choiceIndex: integer("choice_index").notNull(),
    isCorrect: boolean("is_correct").notNull(),
    timeMs: integer("time_ms").notNull(),
    points: integer("points").notNull(),
  },
  (t) => [index("game_answers_game_idx").on(t.gameId)],
);

export const usersRelations = relations(users, ({ many }) => ({
  quizzes: many(quizzes),
}));

export const quizzesRelations = relations(quizzes, ({ one, many }) => ({
  owner: one(users, { fields: [quizzes.ownerId], references: [users.id] }),
  questions: many(questions),
}));

export const questionsRelations = relations(questions, ({ one, many }) => ({
  quiz: one(quizzes, { fields: [questions.quizId], references: [quizzes.id] }),
  choices: many(choices),
}));

export const choicesRelations = relations(choices, ({ one }) => ({
  question: one(questions, { fields: [choices.questionId], references: [questions.id] }),
}));

export const gamesRelations = relations(games, ({ many }) => ({
  players: many(gamePlayers),
  answers: many(gameAnswers),
}));

export const gamePlayersRelations = relations(gamePlayers, ({ one }) => ({
  game: one(games, { fields: [gamePlayers.gameId], references: [games.id] }),
}));

export const gameAnswersRelations = relations(gameAnswers, ({ one }) => ({
  game: one(games, { fields: [gameAnswers.gameId], references: [games.id] }),
  player: one(gamePlayers, { fields: [gameAnswers.playerId], references: [gamePlayers.id] }),
}));
