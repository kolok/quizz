export type PointsType = "standard" | "double" | "none";
export type GameMode = "classic" | "team" | "accuracy";

export const MAX_POINTS = 1000;
/** Below this delay a correct answer always earns the full amount. */
export const INSTANT_ANSWER_MS = 500;

export function pointsMultiplier(points: PointsType): number {
  if (points === "double") return 2;
  if (points === "none") return 0;
  return 1;
}

/**
 * Points for one answer.
 * - classic/team: up to 1000, decreasing linearly with time down to 500 at the deadline.
 *   (20 s question: < 0.5 s → 1000, 10 s → 750, 20 s → 500)
 * - accuracy: only correctness counts, a correct answer is always worth 1000.
 * A wrong answer is worth 0. The question's points setting multiplies the result.
 */
export function computePoints(args: {
  correct: boolean;
  elapsedMs: number;
  timeLimitS: number;
  points: PointsType;
  mode: GameMode;
}): number {
  const { correct, elapsedMs, timeLimitS, points, mode } = args;
  const multiplier = pointsMultiplier(points);
  if (!correct || multiplier === 0) return 0;
  if (mode === "accuracy" || elapsedMs < INSTANT_ANSWER_MS) return MAX_POINTS * multiplier;
  const ratio = Math.min(1, Math.max(0, elapsedMs / (timeLimitS * 1000)));
  return Math.round(MAX_POINTS * (1 - ratio / 2)) * multiplier;
}
