import { describe, expect, it } from "vitest";
import { computePoints, pointsMultiplier } from "@/lib/scoring";

const base = { correct: true, timeLimitS: 20, points: "standard", mode: "classic" } as const;

describe("computePoints", () => {
  it("follows the reference table for a 20 s question", () => {
    expect(computePoints({ ...base, elapsedMs: 400 })).toBe(1000);
    expect(computePoints({ ...base, elapsedMs: 10_000 })).toBe(750);
    expect(computePoints({ ...base, elapsedMs: 20_000 })).toBe(500);
  });

  it("never goes below half points, even after the deadline", () => {
    expect(computePoints({ ...base, elapsedMs: 25_000 })).toBe(500);
  });

  it("gives nothing for a wrong answer", () => {
    expect(computePoints({ ...base, correct: false, elapsedMs: 100 })).toBe(0);
  });

  it("applies the question's points setting", () => {
    expect(computePoints({ ...base, points: "double", elapsedMs: 10_000 })).toBe(1500);
    expect(computePoints({ ...base, points: "none", elapsedMs: 100 })).toBe(0);
    expect(pointsMultiplier("double")).toBe(2);
  });

  it("ignores speed in accuracy mode", () => {
    expect(computePoints({ ...base, mode: "accuracy", elapsedMs: 19_000 })).toBe(1000);
    expect(computePoints({ ...base, mode: "accuracy", points: "double", elapsedMs: 19_000 })).toBe(
      2000,
    );
  });
});
