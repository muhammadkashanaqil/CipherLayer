import { describe, expect, it } from "vitest";
import { estimateStrength } from "./password";

describe("estimateStrength", () => {
  it("returns an empty result for an empty password", () => {
    expect(estimateStrength("")).toMatchObject({ score: 0, label: "", tips: [] });
  });

  it("rates too-short passwords as very weak and says why", () => {
    const s = estimateStrength("Ab1!xyz");
    expect(s.score).toBe(0);
    expect(s.tips[0]).toMatch(/at least 8/);
  });

  it.each(["password", "Password123", "12345678", "qwertyuiop", "letmein123"])("flags the common password %s as weak", (pw) => {
    expect(estimateStrength(pw).score).toBeLessThanOrEqual(1);
  });

  it("penalises repeated characters and simple sequences", () => {
    expect(estimateStrength("aaaaaaaaaa").score).toBeLessThanOrEqual(1);
    expect(estimateStrength("abcdefgh").score).toBeLessThan(estimateStrength("hdgbfcea").score + 1);
    expect(estimateStrength("abcdefgh").tips.join(" ")).toMatch(/sequences/);
  });

  it("rewards length and variety", () => {
    const weak = estimateStrength("sunnyday").score;
    const better = estimateStrength("Sunny-Day-7!").score;
    const best = estimateStrength("correct horse battery staple").score;
    expect(better).toBeGreaterThan(weak);
    expect(best).toBe(4);
  });

  it("gives higher scores monotonically for increasing length of random-looking text", () => {
    const scores = ["kT9#mQ2$", "kT9#mQ2$vL5!", "kT9#mQ2$vL5!xR8&nB4*"].map((p) => estimateStrength(p).score);
    expect(scores[0]).toBeLessThanOrEqual(scores[1]);
    expect(scores[1]).toBeLessThanOrEqual(scores[2]);
    expect(scores[2]).toBe(4);
  });

  it("respects a custom minimum length", () => {
    expect(estimateStrength("kT9#mQ2$vL5!", 16).score).toBe(0);
  });

  it("handles unicode passwords", () => {
    expect(estimateStrength("пароль-密码-🔐-Ab9").score).toBeGreaterThanOrEqual(3);
  });
});
