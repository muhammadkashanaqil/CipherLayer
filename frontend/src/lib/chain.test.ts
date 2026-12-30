import { describe, expect, it } from "vitest";
import { createItem, describeChain, move, presetItems, removeAt } from "./chain";
import { CONFIG } from "../test/fixtures";

describe("chain helpers", () => {
  it("creates items with unique ids even for the same cipher", () => {
    const a = createItem("hill");
    const b = createItem("hill");
    expect(a.id).not.toBe(b.id);
    expect(a.name).toBe(b.name);
  });

  it("moves items and ignores out-of-range moves", () => {
    expect(move([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    expect(move([1, 2, 3], 2, 0)).toEqual([3, 1, 2]);
    expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(move([1, 2, 3], 1, 3)).toEqual([1, 2, 3]);
    const input = [1, 2, 3];
    move(input, 0, 1);
    expect(input).toEqual([1, 2, 3]);                      // does not mutate
  });

  it("removes by index", () => {
    expect(removeAt(["a", "b", "c"], 1)).toEqual(["a", "c"]);
  });

  it("builds presets only from ciphers the server offers for files", () => {
    expect(presetItems("recommended", CONFIG.ciphers, 10).map((i) => i.name)).toEqual(["vigenere", "hill", "transposition"]);
    expect(presetItems("all", CONFIG.ciphers, 10)).toHaveLength(5);
    expect(presetItems("all", CONFIG.ciphers, 2)).toHaveLength(2);
    const noHill = CONFIG.ciphers.filter((c) => c.name !== "hill");
    expect(presetItems("recommended", noHill, 10).map((i) => i.name)).toEqual(["vigenere", "transposition"]);
  });

  it("maps names to display names", () => {
    expect(describeChain(["hill", "transposition", "unknown"], CONFIG.ciphers)).toEqual(["Hill", "Columnar Transposition", "unknown"]);
  });
});
