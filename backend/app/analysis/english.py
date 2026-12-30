"""English language statistics used to score candidate plaintexts."""
from __future__ import annotations

import numpy as np

# Relative letter frequencies of English (percent), A..Z
_LETTER_PCT = [8.167, 1.492, 2.782, 4.253, 12.702, 2.228, 2.015, 6.094, 6.966, 0.153, 0.772, 4.025,
               2.406, 6.749, 7.507, 1.929, 0.095, 5.987, 6.327, 9.056, 2.758, 0.978, 2.360, 0.150,
               1.974, 0.074]
ENGLISH_FREQ = np.array(_LETTER_PCT, dtype=np.float64) / sum(_LETTER_PCT)

IC_ENGLISH = 0.0667
IC_RANDOM = 1 / 26

# Most common English bigrams / trigrams (percent of all n-grams, approximate)
_BIGRAM_PCT = {
    "TH": 1.52, "HE": 1.28, "IN": 0.94, "ER": 0.94, "AN": 0.82, "RE": 0.68, "ND": 0.63, "AT": 0.59,
    "ON": 0.57, "NT": 0.56, "HA": 0.56, "ES": 0.56, "ST": 0.55, "EN": 0.55, "ED": 0.53, "TO": 0.52,
    "IT": 0.50, "OU": 0.50, "EA": 0.47, "HI": 0.46, "IS": 0.46, "OR": 0.43, "TI": 0.34, "AS": 0.33,
    "TE": 0.27, "ET": 0.19, "NG": 0.18, "OF": 0.16, "AL": 0.09, "DE": 0.09, "SE": 0.08, "LE": 0.08,
    "SA": 0.06, "SI": 0.05, "AR": 0.04, "VE": 0.04, "RA": 0.04, "LD": 0.02, "UR": 0.02,
}
_TRIGRAM_PCT = {
    "THE": 1.81, "AND": 0.73, "ING": 0.72, "ENT": 0.42, "ION": 0.42, "HER": 0.36, "FOR": 0.34,
    "THA": 0.33, "NTH": 0.33, "INT": 0.32, "ERE": 0.31, "TIO": 0.31, "TER": 0.30, "EST": 0.28,
    "ERS": 0.28, "ATI": 0.26, "HAT": 0.26, "ATE": 0.25, "ALL": 0.25, "ETH": 0.24, "HES": 0.24,
    "VER": 0.24, "HIS": 0.24, "OFT": 0.22, "ITH": 0.21, "FTH": 0.21, "STH": 0.21, "OTH": 0.21,
    "RES": 0.21, "ONT": 0.20,
}
_BI_FLOOR, _TRI_FLOOR = 0.01, 0.005


def _build(table: dict[str, float], size: int, floor: float) -> np.ndarray:
    arr = np.full((26,) * size, np.log10(floor / 100), dtype=np.float32)
    for gram, pct in table.items():
        arr[tuple(ord(c) - 65 for c in gram)] = np.log10(pct / 100)
    return arr


BIGRAM_LOG = _build(_BIGRAM_PCT, 2, _BI_FLOOR)
TRIGRAM_LOG = _build(_TRIGRAM_PCT, 3, _TRI_FLOOR)


def ngram_score(arr: np.ndarray) -> float:
    """Log-likelihood style score (higher = more English-like) for one array of 0..25."""
    a = np.asarray(arr, dtype=np.intp)
    if a.size < 3:
        return float("-inf")
    return float(BIGRAM_LOG[a[:-1], a[1:]].sum() + TRIGRAM_LOG[a[:-2], a[1:-1], a[2:]].sum())


def ngram_score_batch(batch: np.ndarray) -> np.ndarray:
    """Same score for many candidates at once. batch shape (num, length)."""
    b = batch.astype(np.intp, copy=False)
    return (BIGRAM_LOG[b[:, :-1], b[:, 1:]].sum(axis=1)
            + TRIGRAM_LOG[b[:, :-2], b[:, 1:-1], b[:, 2:]].sum(axis=1))
