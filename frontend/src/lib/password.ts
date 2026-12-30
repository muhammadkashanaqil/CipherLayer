/**
 * A small, dependency-free password strength estimate (a heuristic, not a guarantee).
 * It estimates entropy from length and character variety, and penalises repeats, simple
 * sequences and very common passwords. The server separately enforces the minimum length.
 */
export type StrengthScore = 0 | 1 | 2 | 3 | 4;

export interface Strength {
  score: StrengthScore;
  label: string;
  bits: number;
  tips: string[];
}

const LABELS = ["Very weak", "Weak", "Fair", "Good", "Strong"] as const;

const COMMON = [
  "password", "passw0rd", "123456", "12345678", "qwerty", "qwertyui", "abc123", "letmein", "welcome", "admin",
  "iloveyou", "monkey", "dragon", "football", "baseball", "master", "login", "princess", "sunshine", "trustno1",
  "000000", "111111", "123123", "secret", "changeme",
];

function hasSequence(pw: string): boolean {
  const s = pw.toLowerCase();
  for (let i = 0; i + 3 <= s.length; i++) {
    const a = s.charCodeAt(i), b = s.charCodeAt(i + 1), c = s.charCodeAt(i + 2);
    if ((b - a === 1 && c - b === 1) || (a - b === 1 && b - c === 1)) return true;
  }
  return false;
}

export function estimateStrength(password: string, minLength = 8): Strength {
  if (!password) return { score: 0, label: "", bits: 0, tips: [] };

  const chars = [...password];
  const len = chars.length;
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[ -/:-@[-`{-~]/.test(password)) pool += 33;
  if (/[^\x00-\x7f]/.test(password)) pool += 100;
  pool = Math.max(pool, 10);

  const unique = new Set(chars).size;
  const effective = unique + 0.35 * (len - unique);          // repeated characters add little
  let bits = effective * Math.log2(pool);

  const tips: string[] = [];
  const lower = password.toLowerCase();
  const common = COMMON.some((w) => lower.includes(w));
  const sequence = hasSequence(password);
  if (sequence) bits -= 8;

  let score: StrengthScore = bits < 28 ? 0 : bits < 36 ? 1 : bits < 50 ? 2 : bits < 70 ? 3 : 4;
  if (common) score = Math.min(score, 1) as StrengthScore;
  if (len < minLength) score = 0;

  if (len < minLength) tips.push(`Use at least ${minLength} characters.`);
  else if (len < 12) tips.push("A longer password (12+ characters) is much stronger.");
  if (common) tips.push("Avoid common words and passwords.");
  if (sequence) tips.push("Avoid simple sequences like abc or 123.");
  if (unique < len * 0.6) tips.push("Avoid repeating the same characters.");
  if (pool < 52 && len >= minLength) tips.push("Mix upper and lower case letters, numbers and symbols.");

  return { score, label: LABELS[score], bits: Math.max(0, Math.round(bits)), tips };
}
