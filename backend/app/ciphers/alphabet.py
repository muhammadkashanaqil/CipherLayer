"""Alphabets and text <-> index conversion shared by every cipher.

Two modes, selected by the modulus ``m``:

* m = 26 -> "text mode": classic A-Z (Visualizer + Cryptanalysis Lab).
* m = 64 -> "file mode": the 64 symbols of the Base64 alphabet (file pipeline).
"""
from __future__ import annotations

import numpy as np

ALPHA26 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
ALPHA64 = ALPHA26 + ALPHA26.lower() + "0123456789+/"  # standard Base64 order
MODULI = (26, 64)


def alphabet_for(m: int) -> str:
    if m == 26:
        return ALPHA26
    if m == 64:
        return ALPHA64
    raise ValueError(f"Unsupported modulus {m}; use 26 (text mode) or 64 (file mode).")


def pad_value(m: int) -> int:
    """Symbol used to pad blocks: 'X' in text mode, index 0 ('A') in file mode."""
    return 23 if m == 26 else 0


def normalize_text(text: str) -> str:
    """Upper-case and keep only A-Z (what the classical ciphers work on)."""
    return "".join(ch for ch in text.upper() if "A" <= ch <= "Z")


_LOOKUP: dict[int, np.ndarray] = {}


def _lookup(m: int) -> np.ndarray:
    if m not in _LOOKUP:
        table = np.full(256, 255, dtype=np.uint8)
        for i, ch in enumerate(alphabet_for(m)):
            table[ord(ch)] = i
        _LOOKUP[m] = table
    return _LOOKUP[m]


def to_indices(text: str, m: int) -> np.ndarray:
    """Convert a string to an array of symbol indices (strict: no stripping)."""
    try:
        raw = text.encode("ascii")
    except UnicodeEncodeError as exc:
        raise ValueError("Text contains non-ASCII characters.") from exc
    idx = _lookup(m)[np.frombuffer(raw, dtype=np.uint8)]
    if idx.size and (idx == 255).any():
        raise ValueError("Text contains characters outside the cipher alphabet.")
    return idx


def from_indices(arr, m: int) -> str:
    """Convert an array of symbol indices back to a string."""
    table = np.frombuffer(alphabet_for(m).encode("ascii"), dtype=np.uint8)
    return table[np.asarray(arr)].tobytes().decode("ascii")
