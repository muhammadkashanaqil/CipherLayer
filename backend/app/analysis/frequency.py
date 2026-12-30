from __future__ import annotations

from collections import Counter

import numpy as np

from app.ciphers.alphabet import ALPHA26

from .common import chi_squared, clean_letters, counts26, index_of_coincidence, letters
from .english import ENGLISH_FREQ, IC_ENGLISH, IC_RANDOM


def _suggest(ic: float, n: int) -> str:
    if n < 50:
        return "Too little text for a reliable guess; paste at least 50 letters."
    if ic >= 0.060:
        return ("The index of coincidence is close to English (0.067). This looks like plain English, a transposition, "
                "or a single-alphabet substitution such as Caesar: letter frequencies survive.")
    if ic >= 0.050:
        return "Between English and random: possibly a polyalphabetic cipher with a short key, or a short text."
    if ic >= 0.042:
        return ("Noticeably flatter than English: typical of a polyalphabetic cipher (Vigenère, Autokey) "
                "or a digraph cipher (Playfair).")
    return "Close to random (0.038): typical of Hill, a long-key polyalphabetic cipher, or modern encryption."


def analyse_frequency(text: str) -> dict:
    arr = clean_letters(text, min_len=2, what="Text")
    n = len(arr)
    c = counts26(arr)
    ic = index_of_coincidence(arr)
    bigrams = Counter(letters(arr[i:i + 2]) for i in range(n - 1))
    order = np.argsort(-c, kind="stable")[:5]
    return {
        "length": n,
        "letters": list(ALPHA26),
        "counts": [int(x) for x in c],
        "frequencies": [round(float(x) * 100 / n, 3) for x in c],
        "english": [round(float(x) * 100, 3) for x in ENGLISH_FREQ],
        "most_common": [{"letter": ALPHA26[int(i)], "count": int(c[i])} for i in order],
        "ic": round(ic, 5),
        "ic_english": IC_ENGLISH,
        "ic_random": round(IC_RANDOM, 5),
        "chi2_vs_english": round(chi_squared(c), 2),
        "top_bigrams": [{"pair": p, "count": k} for p, k in bigrams.most_common(10)],
        "suggestion": _suggest(ic, n),
    }
