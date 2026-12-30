"""Breaking Vigenère: (1) find the key length with the index of coincidence (plus Kasiski),
(2) solve each column as an independent Caesar cipher with chi-squared frequency analysis."""
from __future__ import annotations

from collections import defaultdict
from math import gcd

import numpy as np

from app.ciphers.alphabet import ALPHA26

from .common import chi_squared, clean_letters, counts26, index_of_coincidence, letters
from .english import ENGLISH_FREQ

MIN_LETTERS = 20
RELIABLE_LETTERS = 100


def average_column_ic(arr: np.ndarray, length: int) -> float:
    cols = [arr[i::length] for i in range(length)]
    return float(np.mean([index_of_coincidence(c) for c in cols]))


def kasiski(arr: np.ndarray, max_factor: int = 20) -> dict:
    """Repeated trigrams: their distances are multiples of the key length."""
    text = letters(arr)
    seen: dict[str, list[int]] = defaultdict(list)
    for i in range(len(text) - 2):
        seen[text[i:i + 3]].append(i)
    distances, repeats = [], []
    for gram, pos in seen.items():
        if len(pos) > 1:
            ds = [b - a for a, b in zip(pos, pos[1:])]
            distances += ds
            repeats.append({"sequence": gram, "occurrences": len(pos), "distances": ds[:6]})
    repeats.sort(key=lambda r: (-r["occurrences"], r["sequence"]))
    factor_counts = {f: sum(1 for d in distances if d % f == 0) for f in range(2, max_factor + 1)}
    top = sorted(factor_counts.items(), key=lambda kv: (-kv[1], kv[0]))[:6]
    return {"repeated_sequences": repeats[:8], "distance_count": len(distances),
            "likely_factors": [{"factor": f, "count": c} for f, c in top if c > 0]}


def solve_column(col: np.ndarray) -> dict:
    """Chi-squared of the column for each of the 26 possible shifts."""
    c = counts26(col)
    expected = len(col) * ENGLISH_FREQ
    idx = (np.arange(26)[None, :] + np.arange(26)[:, None]) % 26      # row s: plain letter j <- cipher letter j+s
    chi = (((c[idx] - expected) ** 2) / expected).sum(axis=1)
    best = int(np.argmin(chi))
    return {"best_shift": best, "key_letter": ALPHA26[best], "chi2_scores": [round(float(x), 1) for x in chi],
            "letter_counts": [int(x) for x in c]}


def vigenere_break(ciphertext: str, max_key_length: int = 20, key_length: int | None = None) -> dict:
    arr = clean_letters(ciphertext, min_len=MIN_LETTERS, what="Ciphertext")
    n = len(arr)
    max_len = max(1, min(max_key_length, n // 3))
    ic_table = [{"key_length": L, "avg_ic": round(average_column_ic(arr, L), 5)} for L in range(1, max_len + 1)]
    best_ic = max(r["avg_ic"] for r in ic_table)

    def solve(length: int):
        cols = [{"column": i, **solve_column(arr[i::length])} for i in range(length)]
        sh = np.array([c["best_shift"] for c in cols])
        pl = (arr - np.resize(sh, n)) % 26
        return cols, sh, pl, chi_squared(counts26(pl))

    if key_length is not None:
        if not 1 <= key_length <= max_len:
            raise ValueError(f"Key length must be between 1 and {max_len} for this text.")
        chosen, source = key_length, "user"
        columns, shifts, plain, _ = solve(chosen)
    else:
        # Candidate lengths: those whose columns look about as English as the best length (multiples tie).
        # Among them take the SMALLEST whose decrypted text is nearly as English as the best candidate;
        # this rejects flukes, because a wrong (too short) length leaves the text garbled.
        cands = [r["key_length"] for r in ic_table if r["avg_ic"] >= 0.9 * best_ic][:8]
        solved = {L: solve(L) for L in cands}
        best_chi = min(v[3] for v in solved.values())
        chosen = next(L for L in cands if solved[L][3] <= 1.5 * best_chi + 5)
        source = "auto"
        columns, shifts, plain, _ = solved[chosen]
    warnings = []
    if n < RELIABLE_LETTERS:
        warnings.append(f"Only {n} letters: statistics are unreliable below about {RELIABLE_LETTERS}.")
    if n / chosen < 20:
        warnings.append("Fewer than 20 letters per key position: some key letters may be wrong.")

    return {
        "length": n, "max_key_length_tested": max_len,
        "ic_table": ic_table, "ic_english": 0.0667,
        "kasiski": kasiski(arr),
        "key_length": chosen, "key_length_source": source,
        "key": letters(shifts), "columns": columns,
        "plaintext": letters(plain),
        "english_chi2": round(chi_squared(counts26(plain)), 2),
        "warnings": warnings,
    }
