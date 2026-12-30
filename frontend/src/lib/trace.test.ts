import { describe, expect, it } from "vitest";
import {
  EXAMPLES, cleanLetters, findInGrid, inputUnits, outputSoFar, transpositionGrid, type PlayfairTrace, type TranspositionTrace,
} from "./trace";
import { trace } from "../test/traces";

describe("cleanLetters", () => {
  it("keeps only A-Z in upper case", () => {
    expect(cleanLetters("Attack at dawn! 123 é")).toBe("ATTACKATDAWN");
    expect(cleanLetters("1234 !!")).toBe("");
  });
});

describe("outputSoFar", () => {
  it.each(["caesar", "vigenere", "autokey", "playfair", "hill", "transposition"])("%s: grows step by step and ends with the full output", (name) => {
    const t = trace(name, "encrypt");
    expect(outputSoFar(t, 0).length).toBeGreaterThan(0);
    expect(outputSoFar(t, 0).length).toBeLessThan(outputSoFar(t, t.steps.length - 1).length + 1);
    expect(outputSoFar(t, t.steps.length - 1)).toBe(t.output);
  });

  it("shows one letter per step for shift ciphers", () => {
    const t = trace("vigenere", "encrypt");
    expect(outputSoFar(t, 0)).toBe("L");
    expect(outputSoFar(t, 3)).toBe("LXFO");
  });

  it("shows two letters per step for Playfair and a block per step for Hill", () => {
    expect(outputSoFar(trace("playfair", "encrypt"), 1)).toHaveLength(4);
    expect(outputSoFar(trace("hill", "encrypt"), 1)).toHaveLength(6);
  });

  it("does not reveal a Transposition decryption before it is finished", () => {
    const t = trace("transposition", "decrypt");
    expect(outputSoFar(t, 0)).toBe("");
    expect(outputSoFar(t, t.steps.length - 2)).toBe("");
    expect(outputSoFar(t, t.steps.length - 1)).toBe(t.output);
  });

  it("round trips: decrypting the encrypted output gives back the (padded) input", () => {
    for (const name of ["caesar", "vigenere", "autokey", "hill", "transposition"]) {
      expect(trace(name, "decrypt").output).toBe(trace(name, "encrypt").input);
    }
  });
});

describe("inputUnits", () => {
  it("splits input into letters, digraphs or blocks", () => {
    expect(inputUnits(trace("caesar", "encrypt"))).toHaveLength(10);
    expect(inputUnits(trace("playfair", "encrypt"))[0]).toBe("IN");
    expect(inputUnits(trace("hill", "encrypt"))[0]).toBe("ATT");
    expect(inputUnits(trace("transposition", "encrypt"))).toEqual([]);
  });
});

describe("findInGrid", () => {
  const grid = (trace("playfair", "encrypt") as PlayfairTrace).meta.grid;
  it("finds letters and treats J as I", () => {
    expect(findInGrid(grid, "M")).toEqual([0, 0]);
    expect(findInGrid(grid, "J")).toEqual(findInGrid(grid, "I"));
    expect(findInGrid(grid, "?")).toBeNull();
  });
  it("agrees with the positions the backend reports", () => {
    const t = trace("playfair", "encrypt") as PlayfairTrace;
    for (const s of t.steps) {
      expect(findInGrid(grid, s.input_pair[0])).toEqual(s.positions[0]);
      expect(findInGrid(grid, s.input_pair[1])).toEqual(s.positions[1]);
    }
  });
});

describe("transpositionGrid", () => {
  it("encryption: full grid from the start, columns marked as they are read", () => {
    const t = trace("transposition", "encrypt") as TranspositionTrace;
    const g0 = transpositionGrid(t, 0);
    expect(g0.rows).toBe(3);
    expect(g0.cols).toBe(6);
    expect(g0.cells[0].join("")).toBe("WEARED");
    expect(g0.cells.flat().every((c) => c !== null)).toBe(true);
    expect(g0.activeColumn).toBe(4);                        // ZEBRAS: column of "A" is read first
    expect([...g0.doneColumns]).toEqual([4]);
    expect(transpositionGrid(t, 5).doneColumns.size).toBe(6);
  });

  it("decryption: grid starts empty and fills one column per step", () => {
    const t = trace("transposition", "decrypt") as TranspositionTrace;
    const g0 = transpositionGrid(t, 0);
    expect(g0.cells.flat().filter((c) => c !== null)).toHaveLength(3);          // one column of 3 letters
    expect(g0.cells.map((r) => r[4])).toEqual(["W", "I", "R"].map(() => expect.any(String)));
    expect(g0.cells[0][0]).toBeNull();
    const gEnd = transpositionGrid(t, t.steps.length - 1);
    expect(gEnd.cells.map((r) => r.join("")).join("")).toBe(t.output);           // finished grid read row by row
    expect(gEnd.cells.flat().every((c) => c !== null)).toBe(true);
  });
});

describe("EXAMPLES", () => {
  it("has a starting example for every cipher the visualizer offers", () => {
    for (const name of ["caesar", "vigenere", "autokey", "playfair", "hill", "transposition"]) {
      expect(EXAMPLES[name].key.length).toBeGreaterThan(0);
      expect(cleanLetters(EXAMPLES[name].text).length).toBeGreaterThan(0);
    }
  });
});
