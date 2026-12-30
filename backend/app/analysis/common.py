from __future__ import annotations

import numpy as np

from app.ciphers.alphabet import ALPHA26, normalize_text, to_indices

from .english import ENGLISH_FREQ


def clean_letters(text: str, min_len: int = 1, max_len: int = 20000, what: str = "Text") -> np.ndarray:
    cleaned = normalize_text(text)
    if len(cleaned) < min_len:
        raise ValueError(f"{what} needs at least {min_len} letters (A-Z); it has {len(cleaned)}.")
    if len(cleaned) > max_len:
        raise ValueError(f"{what} is too long (max {max_len} letters).")
    return to_indices(cleaned, 26).astype(np.int64)


def letters(arr) -> str:
    return "".join(ALPHA26[int(i)] for i in arr)


def counts26(arr: np.ndarray) -> np.ndarray:
    return np.bincount(arr, minlength=26).astype(np.float64)


def index_of_coincidence(arr: np.ndarray) -> float:
    n = len(arr)
    if n < 2:
        return 0.0
    c = counts26(arr)
    return float((c * (c - 1)).sum() / (n * (n - 1)))


def chi_squared(counts: np.ndarray) -> float:
    """Chi-squared distance between observed letter counts and English (lower = more English)."""
    n = counts.sum()
    if n == 0:
        return float("inf")
    expected = n * ENGLISH_FREQ
    return float(((counts - expected) ** 2 / expected).sum())
