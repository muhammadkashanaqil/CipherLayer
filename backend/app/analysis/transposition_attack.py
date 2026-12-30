"""Brute-force attack on columnar transposition (ciphertexts padded to full rectangles, as this app produces).

Transposition only rearranges letters, so letter frequencies cannot rank candidates; instead every
column ordering is tried and scored with English bigram/trigram statistics."""
from __future__ import annotations

import time
from itertools import permutations
from math import factorial

import numpy as np

from .common import clean_letters, letters
from .english import ngram_score_batch

CHUNK = 2000
MAX_LETTERS = 1000
HARD_MAX_KEY = 8


def transposition_bruteforce(ciphertext: str, max_key_length: int = 8, top: int = 5,
                             time_limit: float = 20.0) -> dict:
    arr = clean_letters(ciphertext, min_len=12, max_len=MAX_LETTERS, what="Ciphertext").astype(np.uint8)
    n = len(arr)
    max_key_length = min(max_key_length, HARD_MAX_KEY)
    lengths = [k for k in range(2, max_key_length + 1) if n % k == 0]
    if not lengths:
        raise ValueError(f"The ciphertext length ({n}) is not a multiple of any key length from 2 to {max_key_length}. "
                         "This attack needs a ciphertext padded to a full rectangle.")
    start = time.perf_counter()
    candidates, tried, timed_out = [], 0, False
    for k in lengths:
        rows = n // k
        cols = arr.reshape(k, rows)                      # chunk i = i-th column read
        perms = np.array(list(permutations(range(k))), dtype=np.intp)   # perms[j][col] = position col was read at
        for s in range(0, len(perms), CHUNK):
            if time.perf_counter() - start > time_limit:
                timed_out = True
                break
            block = perms[s:s + CHUNK]
            grids = cols[block]                          # (b, k, rows): grid column `col` = chunk block[col]
            plain = grids.transpose(0, 2, 1).reshape(len(block), n)
            scores = ngram_score_batch(plain)
            tried += len(block)
            for j in np.argsort(-scores)[:top]:
                candidates.append((float(scores[j]), k, block[j].copy(), plain[j].copy()))
        if timed_out:
            break
    candidates.sort(key=lambda t: -t[0])
    results = []
    for score, k, inv, plain in candidates[:top]:
        order = np.argsort(inv)                           # column read order (what the cipher's key encodes)
        results.append({"key_length": k, "column_order": [int(x) for x in order],
                        "ranks": [int(x) + 1 for x in inv], "plaintext": letters(plain),
                        "score": round(score, 1)})
    return {
        "length": n, "key_lengths_tested": lengths, "candidates_tried": tried,
        "search_space": sum(factorial(k) for k in lengths), "timed_out": timed_out,
        "results": results, "best": results[0] if results else None,
        "note": "Padding letters (usually X) may appear at the end of the plaintext.",
    }
