// Shapes returned by the /api/analysis/* endpoints (Cryptanalysis Lab).

export interface Sample {
  id: string;
  title: string;
  text: string;
}

export interface GenerateRequest {
  cipher: string;
  key: string;
  text: string;
}

export interface GenerateResponse {
  cipher: string;
  plaintext: string;
  ciphertext: string;
  note: string;
}

export interface FrequencyResult {
  length: number;
  letters: string[];
  counts: number[];
  /** percent of the text, A..Z */
  frequencies: number[];
  /** typical English percentages, A..Z */
  english: number[];
  most_common: { letter: string; count: number }[];
  ic: number;
  ic_english: number;
  ic_random: number;
  chi2_vs_english: number;
  top_bigrams: { pair: string; count: number }[];
  suggestion: string;
}

export interface CaesarCandidate {
  shift: number;
  key_letter: string;
  plaintext: string;
  chi2: number;
  rank: number;
}

export interface CaesarResult {
  length: number;
  /** all 26 shifts, in shift order */
  candidates: CaesarCandidate[];
  best_shift: number;
  best_key_letter: string;
  plaintext: string;
  confidence: "high" | "low";
}

export interface VigenereColumn {
  column: number;
  best_shift: number;
  key_letter: string;
  /** chi-squared for each of the 26 possible shifts */
  chi2_scores: number[];
  letter_counts: number[];
}

export interface VigenereResult {
  length: number;
  max_key_length_tested: number;
  ic_table: { key_length: number; avg_ic: number }[];
  ic_english: number;
  kasiski: {
    repeated_sequences: { sequence: string; occurrences: number; distances: number[] }[];
    distance_count: number;
    likely_factors: { factor: number; count: number }[];
  };
  key_length: number;
  key_length_source: "auto" | "user";
  key: string;
  columns: VigenereColumn[];
  plaintext: string;
  english_chi2: number;
  warnings: string[];
}

export interface HillRequest {
  known_plaintext: string;
  known_ciphertext: string;
  block_size: number;
  target_ciphertext?: string;
}

export interface HillFound {
  found: true;
  block_size: number;
  blocks_available: number;
  method: "inverse" | "crt";
  key_matrix: number[][];
  key_letters: string;
  inverse_key_matrix: number[][];
  determinant_mod_26: number;
  verified_on_blocks: number;
  working: {
    formula: string;
    reason?: string;
    blocks_used?: number[];
    plaintext_matrix_P?: number[][];
    ciphertext_matrix_C?: number[][];
    determinant_of_P_mod_26?: number;
    P_inverse?: number[][];
  };
  target_plaintext?: string;
}

export interface HillNotFound {
  found: false;
  block_size: number;
  blocks_available: number;
  attempts: number;
  message: string;
}

export type HillResult = HillFound | HillNotFound;

export interface TranspositionCandidate {
  key_length: number;
  column_order: number[];
  ranks: number[];
  plaintext: string;
  score: number;
}

export interface TranspositionResult {
  length: number;
  key_lengths_tested: number[];
  candidates_tried: number;
  search_space: number;
  timed_out: boolean;
  results: TranspositionCandidate[];
  best: TranspositionCandidate | null;
  note: string;
}

/** Ciphertext created in the Lab, remembered together with the answer so the student can check their attack. */
export interface Generated {
  cipher: string;
  key: string;
  plaintext: string;
  ciphertext: string;
  note: string;
}
