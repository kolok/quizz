import type { GameMode, PointsType } from "./scoring";
import type { ThemeId } from "./themes";

export type { GameMode, PointsType };

/** The four answer shapes, in display order. */
export const SHAPES = ["triangle", "diamond", "circle", "square"] as const;
export type Shape = (typeof SHAPES)[number];

export const SHAPE_COLORS: Record<Shape, string> = {
  triangle: "#e21b3c",
  diamond: "#1368ce",
  circle: "#d89e00",
  square: "#26890c",
};

export const TIME_LIMITS = [5, 10, 20, 30, 60, 90, 120] as const;

export const MODE_LABELS: Record<GameMode, { label: string; description: string }> = {
  classic: {
    label: "Classique",
    description: "Chacun joue sur son appareil. La vitesse et l'exactitude rapportent des points.",
  },
  team: {
    label: "Équipe",
    description: "Un appareil par équipe, avec un temps de concertation avant chaque question.",
  },
  accuracy: {
    label: "Précision",
    description:
      "Seule l'exactitude compte : chaque bonne réponse vaut 1 000 points, sans bonus de vitesse.",
  },
};

export const POINTS_LABELS: Record<PointsType, string> = {
  standard: "Standard",
  double: "Points doublés",
  none: "Aucun point",
};

export type GameOptions = {
  mode: GameMode;
  showQuestionOnDevices: boolean;
  nicknameGenerator: boolean;
  twoStepJoin: boolean;
  theme: ThemeId;
  music: boolean;
};

export const DEFAULT_OPTIONS: GameOptions = {
  mode: "classic",
  showQuestionOnDevices: false,
  nicknameGenerator: false,
  twoStepJoin: false,
  theme: "violet",
  music: true,
};

export type Phase = "lobby" | "intro" | "question" | "result" | "leaderboard" | "podium";

export type RankedPlayer = {
  id: string;
  nickname: string;
  members: string[];
  score: number;
  delta: number;
  rank: number;
};

export type HostState = {
  pin: string;
  gameId: string | null;
  quizId: string;
  quizTitle: string;
  options: GameOptions;
  phase: Phase;
  players: { id: string; nickname: string; members: string[]; connected: boolean }[];
  twoStepPattern: Shape[] | null;
  questionIndex: number;
  totalQuestions: number;
  question: {
    text: string;
    timeLimit: number;
    points: PointsType;
    choices: { text: string; isCorrect?: boolean }[];
  } | null;
  /** Milliseconds left in the current timed phase (intro or question), at send time. */
  remainingMs: number;
  phaseDurationMs: number;
  answeredCount: number;
  distribution: number[] | null;
  leaderboard: RankedPlayer[];
  podium: RankedPlayer[];
};

export type PlayerResult = {
  answered: boolean;
  correct: boolean;
  points: number;
  correctChoices: number[];
};

export type PlayerState = {
  pin: string;
  playerId: string;
  nickname: string;
  members: string[];
  mode: GameMode;
  theme: ThemeId;
  phase: Phase;
  score: number;
  rank: number;
  totalPlayers: number;
  questionIndex: number;
  totalQuestions: number;
  question: {
    text: string | null;
    choices: (string | null)[];
    timeLimit: number;
    points: PointsType;
  } | null;
  remainingMs: number;
  phaseDurationMs: number;
  answeredChoice: number | null;
  result: PlayerResult | null;
  /** Points needed to pass the player ranked just above. */
  behind: { nickname: string; gap: number } | null;
};

export type JoinInfo = {
  ok: true;
  twoStep: boolean;
  nicknameGenerator: boolean;
  mode: GameMode;
  theme: ThemeId;
};

export type Ack<T = object> = ({ ok: true } & T) | { ok: false; error: string };
