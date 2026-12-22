import { describe, expect, it } from "vitest";
import { generateNickname } from "@/lib/nicknames";

describe("generateNickname", () => {
  it("returns an Adjective Animal nickname", () => {
    expect(generateNickname(new Set())).toMatch(/^\S+ \S+$/);
  });

  it("avoids nicknames already taken (case-insensitive)", () => {
    const taken = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const name = generateNickname(taken);
      expect(taken.has(name.toLowerCase())).toBe(false);
      taken.add(name.toLowerCase());
    }
  });
});
