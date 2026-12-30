import { cleanLetters, EXAMPLES } from "./trace";
import type { CaesarResult, FrequencyResult, VigenereColumn, VigenereResult } from "./lab-types";

export const ATTACKS = [
  { id: "frequency", label: "Frequency" },
  { id: "caesar", label: "Caesar" },
  { id: "vigenere", label: "Vigenère" },
  { id: "hill", label: "Hill" },
  { id: "transposition", label: "Transposition" },
] as const;
export type AttackId = (typeof ATTACKS)[number]["id"];

export function isAttackId(v: string | null): v is AttackId {
  return ATTACKS.some((a) => a.id === v);
}

/** Ciphers the Lab can generate ciphertext with (the backend's /generate list). */
export const GENERATE_CIPHERS = ["caesar", "vigenere", "autokey", "playfair", "hill", "transposition"] as const;

/** Which attack tab is the natural one for a cipher (null = no attack in the Lab, frequency analysis still helps). */
export const SUGGESTED_ATTACK: Record<string, AttackId | null> = {
  caesar: "caesar", vigenere: "vigenere", autokey: "frequency", playfair: "frequency", hill: "hill", transposition: "transposition",
};

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const HILL_KEYS = ["GYBNQKURP", "RRFVSVCCT", "DDCF", "HILL"];          // all verified invertible mod 26
const PLAYFAIR_KEYS = ["MONARCHY", "PLAYFAIR", "SECURITY", "CIPHER", "KEYWORD"];

/** A random key that is valid for the cipher. `rand` is injectable for tests (returns [0,1)). */
export function randomKey(cipher: string, rand: () => number = Math.random): string {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
  const letters = (n: number) => Array.from({ length: n }, () => pick([...LETTERS])).join("");
  switch (cipher) {
    case "caesar": return String(1 + Math.floor(rand() * 25));
    case "vigenere": return letters(5 + Math.floor(rand() * 4));
    case "autokey": return letters(4 + Math.floor(rand() * 4));
    case "transposition": return letters(5 + Math.floor(rand() * 3));
    case "playfair": return pick(PLAYFAIR_KEYS);
    case "hill": return pick(HILL_KEYS);
    default: return EXAMPLES[cipher]?.key ?? "";
  }
}

// ------------------------------------------------------------------ chart data

export function frequencyChartData(r: FrequencyResult) {
  return r.letters.map((letter, i) => ({ letter, text: r.frequencies[i], english: r.english[i] }));
}

export function caesarChartData(r: CaesarResult) {
  return r.candidates.map((c) => ({ shift: `${c.shift} (${c.key_letter})`, chi2: c.chi2 }));
}

export function icChartData(r: VigenereResult) {
  return r.ic_table.map((row) => ({ length: String(row.key_length), ic: row.avg_ic }));
}

export function kasiskiChartData(r: VigenereResult) {
  return r.kasiski.likely_factors.map((f) => ({ factor: String(f.factor), count: f.count }));
}

export function columnChartData(col: VigenereColumn) {
  return col.chi2_scores.map((chi2, shift) => ({ shift: String.fromCharCode(65 + shift), chi2 }));
}

/** Index of the largest value (first on ties). */
export function argMax(values: number[]): number {
  return values.reduce((best, v, i) => (v > values[best] ? i : best), 0);
}

/** Index of the smallest value (first on ties). */
export function argMin(values: number[]): number {
  return values.reduce((best, v, i) => (v < values[best] ? i : best), 0);
}

/** First `max` characters with an ellipsis, for table cells. */
export function preview(text: string, max = 60): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** Known-text lengths for the Hill attack: about 6 blocks per matrix cell is plenty. */
export function hillKnownLength(blockSize: number, available: number): number {
  const wanted = 6 * blockSize * blockSize;
  return Math.min(available - (available % blockSize), wanted);
}

export function lettersOnly(text: string): string {
  return cleanLetters(text);
}

/** Describes how English-like the index of coincidence is, for the callout under the chart. */
export function icVerdict(ic: number): string {
  if (ic >= 0.06) return "English-like";
  if (ic >= 0.05) return "between English and random";
  if (ic >= 0.042) return "flatter than English (polyalphabetic or digraph)";
  return "close to random";
}
