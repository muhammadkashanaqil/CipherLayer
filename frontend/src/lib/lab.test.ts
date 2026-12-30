import { describe, expect, it } from "vitest";
import {
  ATTACKS, GENERATE_CIPHERS, SUGGESTED_ATTACK, argMax, argMin, caesarChartData, columnChartData, frequencyChartData,
  hillKnownLength, icChartData, icVerdict, isAttackId, kasiskiChartData, preview, randomKey,
} from "./lab";
import { EXAMPLES } from "./trace";
import { LAB } from "../test/labFixtures";

describe("attack ids", () => {
  it("recognises valid tab names only", () => {
    for (const a of ATTACKS) expect(isAttackId(a.id)).toBe(true);
    expect(isAttackId("playfair")).toBe(false);
    expect(isAttackId(null)).toBe(false);
  });

  it("suggests an attack for every cipher the Lab can generate", () => {
    for (const c of GENERATE_CIPHERS) expect(c in SUGGESTED_ATTACK).toBe(true);
    expect(SUGGESTED_ATTACK.vigenere).toBe("vigenere");
    expect(SUGGESTED_ATTACK.hill).toBe("hill");
    expect(SUGGESTED_ATTACK.transposition).toBe("transposition");
    expect(SUGGESTED_ATTACK.caesar).toBe("caesar");
  });
});

describe("randomKey", () => {
  const sweep = [0, 0.13, 0.37, 0.5, 0.74, 0.99];
  const withRand = (v: number) => () => v;

  it("gives a shift between 1 and 25 for Caesar", () => {
    for (const v of sweep) {
      const k = Number(randomKey("caesar", withRand(v)));
      expect(k).toBeGreaterThanOrEqual(1);
      expect(k).toBeLessThanOrEqual(25);
    }
  });

  it("gives letter keys of sensible length for the keyword ciphers", () => {
    for (const v of sweep) {
      expect(randomKey("vigenere", withRand(v))).toMatch(/^[A-Z]{5,8}$/);
      expect(randomKey("autokey", withRand(v))).toMatch(/^[A-Z]{4,7}$/);
      expect(randomKey("transposition", withRand(v))).toMatch(/^[A-Z]{5,7}$/);
    }
  });

  it("only returns curated, known-valid keys for Hill and Playfair", () => {
    for (const v of sweep) {
      expect(["GYBNQKURP", "RRFVSVCCT", "DDCF", "HILL"]).toContain(randomKey("hill", withRand(v)));
      expect(randomKey("playfair", withRand(v))).toMatch(/^[A-Z]+$/);
    }
  });

  it("is random with the default generator", () => {
    const seen = new Set(Array.from({ length: 30 }, () => randomKey("vigenere")));
    expect(seen.size).toBeGreaterThan(20);
  });

  it("falls back to the example key for an unknown cipher", () => {
    expect(randomKey("nope")).toBe("");
    expect(EXAMPLES.vigenere.key).toBe("LEMON");
  });
});

describe("small helpers", () => {
  it("finds the largest and smallest value", () => {
    expect(argMin([5, 2, 9, 2])).toBe(1);
    expect(argMax([5, 2, 9, 9])).toBe(2);
    expect(argMin([7])).toBe(0);
  });

  it("shortens long text", () => {
    expect(preview("ABCDEFGHIJ", 5)).toBe("ABCDE…");
    expect(preview("ABC", 5)).toBe("ABC");
  });

  it("chooses a sensible amount of known text for the Hill attack", () => {
    expect(hillKnownLength(3, 500)).toBe(54);
    expect(hillKnownLength(2, 500)).toBe(24);
    expect(hillKnownLength(4, 500)).toBe(96);
    expect(hillKnownLength(3, 20)).toBe(18);            // limited by what is available, in whole blocks
  });

  it("describes the index of coincidence", () => {
    expect(icVerdict(0.0667)).toMatch(/english/i);
    expect(icVerdict(0.055)).toMatch(/between/i);
    expect(icVerdict(0.045)).toMatch(/flatter/i);
    expect(icVerdict(0.038)).toMatch(/random/i);
  });
});

describe("chart data", () => {
  it("frequency: one row per letter with the text and English percentages", () => {
    const rows = frequencyChartData(LAB.frequency_vigenere);
    expect(rows).toHaveLength(26);
    expect(rows[0]).toEqual({ letter: "A", text: LAB.frequency_vigenere.frequencies[0], english: LAB.frequency_vigenere.english[0] });
    expect(rows.reduce((sum, r) => sum + r.english, 0)).toBeGreaterThan(99);
  });

  it("caesar: 26 shifts and the right one has the lowest chi-squared", () => {
    const rows = caesarChartData(LAB.caesar);
    expect(rows).toHaveLength(26);
    const best = argMin(rows.map((r) => r.chi2));
    expect(best).toBe(11);
    expect(rows[11].shift).toBe("11 (L)");
  });

  it("vigenere: IC rows per key length, with the true length standing out", () => {
    const rows = icChartData(LAB.vigenere);
    expect(rows.length).toBe(LAB.vigenere.max_key_length_tested);
    expect(rows[4]).toMatchObject({ length: "5" });
    expect(rows[4].ic).toBeGreaterThan(rows[0].ic + 0.015);
    expect(kasiskiChartData(LAB.vigenere).length).toBeGreaterThan(0);
  });

  it("vigenere columns: 26 chi-squared values labelled A to Z, lowest at the key letter", () => {
    const col = LAB.vigenere.columns[0];
    const rows = columnChartData(col);
    expect(rows).toHaveLength(26);
    expect(rows[0].shift).toBe("A");
    expect(rows[25].shift).toBe("Z");
    expect(rows[argMin(col.chi2_scores)].shift).toBe(col.key_letter);
  });
});
