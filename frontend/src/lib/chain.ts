import type { Cipher } from "./types";

/** One step in the cipher chain. The same cipher may appear several times, so each step has its own id. */
export interface ChainItem {
  id: string;
  name: string;
}

let counter = 0;
export function createItem(name: string): ChainItem {
  counter += 1;
  return { id: `step-${counter}`, name };
}

export const PRESETS: Record<string, string[]> = {
  recommended: ["vigenere", "hill", "transposition"],
  all: ["vigenere", "playfair", "hill", "autokey", "transposition"],
};

/** Preset restricted to ciphers the server actually offers for files. */
export function presetItems(key: keyof typeof PRESETS, available: Cipher[], max: number): ChainItem[] {
  const ok = new Set(available.filter((c) => c.file_mode).map((c) => c.name));
  return PRESETS[key].filter((n) => ok.has(n)).slice(0, max).map(createItem);
}

export function move<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = items.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function removeAt<T>(items: T[], index: number): T[] {
  return items.filter((_, i) => i !== index);
}

export function describeChain(names: string[], ciphers: Cipher[]): string[] {
  const byName = new Map(ciphers.map((c) => [c.name, c.display_name]));
  return names.map((n) => byName.get(n) ?? n);
}
