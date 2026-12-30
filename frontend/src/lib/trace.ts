// Shapes returned by POST /api/visualize, plus pure helpers used by the visualizer views.

export type Mode = "encrypt" | "decrypt";

export interface ShiftStep {
  index: number;
  input_char: string;
  input_value: number;
  key_char: string;
  key_value: number;
  operation: string;
  output_value: number;
  output_char: string;
  /** Autokey only */
  key_source?: "primer" | "plaintext";
}

export interface PlayfairStep {
  pair_index: number;
  input_pair: string;
  positions: [[number, number], [number, number]];
  rule: "same row" | "same column" | "rectangle";
  explanation: string;
  output_pair: string;
}

export interface HillStep {
  block_index: number;
  input_chars: string;
  input_vector: number[];
  computations: string[];
  output_vector: number[];
  output_chars: string;
}

export interface TranspositionStep {
  step: number;
  column_index: number;
  rank: number;
  key_letter: string;
  column_letters: string;
  output_so_far: string;
}

interface Base {
  mode: Mode;
  modulus: number;
  input: string;
  output: string;
  key: { raw: string; display: unknown };
}

export interface CaesarTrace extends Base { cipher: "caesar"; meta: { shift: number }; steps: ShiftStep[] }
export interface VigenereTrace extends Base {
  cipher: "vigenere";
  meta: { key_letters: string; key_length: number; repeated_key: string };
  steps: ShiftStep[];
}
export interface AutokeyTrace extends Base {
  cipher: "autokey";
  meta: { primer: string; key_stream: string };
  steps: ShiftStep[];
}
export interface PlayfairTrace extends Base {
  cipher: "playfair";
  meta: { grid: string[]; prepared_text: string; digraphs: string[]; notes: string[] };
  steps: PlayfairStep[];
}
export interface HillTrace extends Base {
  cipher: "hill";
  meta: {
    block_size: number; matrix: number[][]; inverse_matrix: number[][]; matrix_used: number[][];
    determinant_mod_26: number; determinant_inverse: number; notes: string[];
  };
  steps: HillStep[];
}
export interface TranspositionTrace extends Base {
  cipher: "transposition";
  meta: { keyword: string; ranks: number[]; column_order: number[]; columns: number; grid: string[]; notes: string[] };
  steps: TranspositionStep[];
}

export type Trace = CaesarTrace | VigenereTrace | AutokeyTrace | PlayfairTrace | HillTrace | TranspositionTrace;

export interface VisualizeRequest {
  cipher: string;
  text: string;
  key: string;
  mode: Mode;
}

// ------------------------------------------------------------------ helpers

/** The letters of the text exactly as the cipher sees them (A-Z only, upper case). */
export function cleanLetters(text: string): string {
  return text.toUpperCase().replace(/[^A-Z]/g, "");
}

export function isShiftTrace(t: Trace): t is CaesarTrace | VigenereTrace | AutokeyTrace {
  return t.cipher === "caesar" || t.cipher === "vigenere" || t.cipher === "autokey";
}

/** Everything produced up to and including step `index`, as the visualizer shows it. */
export function outputSoFar(trace: Trace, index: number): string {
  const upto = trace.steps.slice(0, index + 1);
  switch (trace.cipher) {
    case "caesar":
    case "vigenere":
    case "autokey":
      return (upto as ShiftStep[]).map((s) => s.output_char).join("");
    case "playfair":
      return (upto as PlayfairStep[]).map((s) => s.output_pair).join("");
    case "hill":
      return (upto as HillStep[]).map((s) => s.output_chars).join("");
    case "transposition":
      // Encryption reads columns one after another. Decryption only has a complete text at the very end.
      if (trace.mode === "encrypt") return (upto as TranspositionStep[]).map((s) => s.column_letters).join("");
      return index >= trace.steps.length - 1 ? trace.output : "";
  }
}

/** The input split into the units the cipher processes together (letters, digraphs, or blocks). */
export function inputUnits(trace: Trace): string[] {
  switch (trace.cipher) {
    case "caesar":
    case "vigenere":
    case "autokey":
      return trace.input.split("");
    case "playfair":
      return trace.steps.map((s) => s.input_pair);
    case "hill":
      return trace.steps.map((s) => s.input_chars);
    case "transposition":
      return [];
  }
}

/** Where in the Playfair grid do these letters sit? (J shares the I cell.) */
export function findInGrid(grid: string[], letter: string): [number, number] | null {
  const target = letter === "J" ? "I" : letter;
  for (let r = 0; r < grid.length; r++) {
    const c = grid[r].indexOf(target);
    if (c >= 0) return [r, c];
  }
  return null;
}

export interface TranspositionGridState {
  rows: number;
  cols: number;
  /** cell letters; null = not known yet */
  cells: (string | null)[][];
  /** columns already processed (read, or filled) up to and including the current step */
  doneColumns: Set<number>;
  activeColumn: number | null;
}

/**
 * Encryption: the full grid is known from the start; columns are "read out" one by one.
 * Decryption: the grid starts empty and each step drops one received chunk into its column.
 */
export function transpositionGrid(trace: TranspositionTrace, index: number): TranspositionGridState {
  const rows = trace.meta.grid.length;
  const cols = trace.meta.columns;
  const upto = trace.steps.slice(0, index + 1);
  const doneColumns = new Set(upto.map((s) => s.column_index));
  const activeColumn = trace.steps[index]?.column_index ?? null;

  let cells: (string | null)[][];
  if (trace.mode === "encrypt") {
    cells = trace.meta.grid.map((row) => row.split(""));
  } else {
    cells = Array.from({ length: rows }, () => Array<string | null>(cols).fill(null));
    for (const s of upto) {
      for (let r = 0; r < rows; r++) cells[r][s.column_index] = s.column_letters[r] ?? null;
    }
  }
  return { rows, cols, cells, doneColumns, activeColumn };
}

/** Short names/explanations used by the UI for each Playfair rule. */
export const RULE_STYLE: Record<PlayfairStep["rule"], { label: string; cell: string; chip: string }> = {
  "same row": {
    label: "Same row: shift right",
    cell: "bg-amber-200 dark:bg-amber-800",
    chip: "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100",
  },
  "same column": {
    label: "Same column: shift down",
    cell: "bg-sky-200 dark:bg-sky-800",
    chip: "bg-sky-100 text-sky-900 dark:bg-sky-900 dark:text-sky-100",
  },
  rectangle: {
    label: "Rectangle: swap columns",
    cell: "bg-violet-200 dark:bg-violet-800",
    chip: "bg-violet-100 text-violet-900 dark:bg-violet-900 dark:text-violet-100",
  },
};

export interface Example {
  key: string;
  text: string;
}

/** A good starting example for each cipher (all of them work with the backend's validation). */
export const EXAMPLES: Record<string, Example> = {
  caesar: { key: "3", text: "HELLO WORLD" },
  vigenere: { key: "LEMON", text: "ATTACK AT DAWN" },
  autokey: { key: "QUEENLY", text: "ATTACK AT DAWN" },
  playfair: { key: "MONARCHY", text: "INSTRUMENTS" },
  hill: { key: "GYBNQKURP", text: "ATTACK AT DAWN" },
  transposition: { key: "ZEBRAS", text: "WE ARE DISCOVERED" },
};
