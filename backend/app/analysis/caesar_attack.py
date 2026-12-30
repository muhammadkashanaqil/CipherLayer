from __future__ import annotations

import numpy as np

from .common import chi_squared, clean_letters, counts26, letters


def caesar_bruteforce(ciphertext: str) -> dict:
    """Try all 26 shifts and rank them by how English the result looks."""
    arr = clean_letters(ciphertext, min_len=8, what="Ciphertext")
    rows = []
    for shift in range(26):
        plain = (arr - shift) % 26
        rows.append({"shift": shift, "key_letter": letters([shift]), "plaintext": letters(plain),
                     "chi2": round(chi_squared(counts26(plain)), 2)})
    ranked = sorted(rows, key=lambda r: r["chi2"])
    for rank, r in enumerate(ranked, 1):
        r["rank"] = rank
    best = ranked[0]
    second = ranked[1]["chi2"]
    return {
        "length": len(arr),
        "candidates": rows,                                   # in shift order, for display
        "best_shift": best["shift"], "best_key_letter": best["key_letter"],
        "plaintext": best["plaintext"],
        "confidence": "high" if second > 2 * best["chi2"] else "low",
    }
