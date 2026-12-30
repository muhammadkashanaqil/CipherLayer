"""Common interface + helpers for all classical ciphers.

Contract (important for the Phase 2 pipeline)
---------------------------------------------
* ``encrypt(arr, key, m)`` takes a 1-D array of symbol indices in [0, m) and returns
  a uint8 array. It MAY be longer than the input (block padding). The pipeline records
  the length before each step.
* ``decrypt(arr, key, m)`` returns an array with the SAME length as its input. The
  pipeline trims it to the recorded pre-encryption length to drop padding.
* Keys are cipher specific objects; ``key_from_material`` creates one deterministically
  from derived bytes (file mode) and ``parse_key`` creates one from user text (Visualizer).
"""
from __future__ import annotations

from abc import ABC, abstractmethod

import numpy as np

from .alphabet import ALPHA26, ALPHA64, alphabet_for, normalize_text, pad_value, to_indices

MAX_TRACE_CHARS = 200


def check_array(arr, m: int) -> np.ndarray:
    a = np.asarray(arr)
    if a.ndim != 1:
        raise ValueError("Input must be a 1-D array.")
    a = a.astype(np.int32, copy=False)
    if a.size and (a.min() < 0 or a.max() >= m):
        raise ValueError(f"Symbol values must be in [0, {m}).")
    return a


def pad_to_multiple(a: np.ndarray, n: int, m: int) -> np.ndarray:
    extra = (-a.size) % n
    if extra == 0:
        return a
    return np.concatenate([a, np.full(extra, pad_value(m), dtype=a.dtype)])


def parse_keyword(raw: str, m: int, min_len: int = 1) -> list[int]:
    """Turn a user keyword into symbol indices (A-Z for m=26, Base64 symbols for m=64)."""
    if m == 26:
        text = normalize_text(raw)
    else:
        text = raw
    if len(text) < min_len:
        raise ValueError(f"Key must contain at least {min_len} letter(s).")
    return [int(x) for x in to_indices(text, m)]


def prepare_trace_text(text: str, mode: str) -> list[int]:
    if mode not in ("encrypt", "decrypt"):
        raise ValueError("mode must be 'encrypt' or 'decrypt'.")
    cleaned = normalize_text(text)
    if not cleaned:
        raise ValueError("Enter at least one letter (A-Z).")
    if len(cleaned) > MAX_TRACE_CHARS:
        raise ValueError(f"Visualizer supports at most {MAX_TRACE_CHARS} letters.")
    return [int(x) for x in to_indices(cleaned, 26)]


def letters(idx) -> str:
    return "".join(ALPHA26[int(i)] for i in idx)


def shift_steps(in_vals, key_vals, mode: str, sources=None) -> list[dict]:
    """Step list for Caesar / Vigenere / Autokey (all are 'add or subtract a key value')."""
    sign = 1 if mode == "encrypt" else -1
    sym = "+" if sign == 1 else "−"
    steps = []
    for i, (v, k) in enumerate(zip(in_vals, key_vals)):
        raw = v + sign * k
        out = raw % 26
        step = {
            "index": i,
            "input_char": ALPHA26[v], "input_value": v,
            "key_char": ALPHA26[k], "key_value": k,
            "operation": f"{ALPHA26[v]}({v}) {sym} {ALPHA26[k]}({k}) = {raw} mod 26 = {out} → {ALPHA26[out]}",
            "output_value": out, "output_char": ALPHA26[out],
        }
        if sources:
            step["key_source"] = sources[i]
        steps.append(step)
    return steps


class Cipher(ABC):
    id: int
    name: str
    display_name: str
    description: str
    key_help: str

    @abstractmethod
    def encrypt(self, arr, key, m: int) -> np.ndarray: ...

    @abstractmethod
    def decrypt(self, arr, key, m: int) -> np.ndarray: ...

    @abstractmethod
    def key_from_material(self, material: bytes, m: int): ...

    @abstractmethod
    def parse_key(self, raw: str, m: int = 26): ...

    @abstractmethod
    def key_display(self, key): ...

    @abstractmethod
    def trace(self, text: str, raw_key: str, mode: str = "encrypt") -> dict: ...

    def info(self) -> dict:
        return {
            "id": self.id, "name": self.name, "display_name": self.display_name,
            "description": self.description, "key_help": self.key_help,
        }

    # helper so subclasses build a uniform trace envelope
    def _envelope(self, mode, text_in, text_out, raw_key, key, meta, steps) -> dict:
        return {
            "cipher": self.name, "mode": mode, "modulus": 26,
            "input": text_in, "output": text_out,
            "key": {"raw": raw_key, "display": self.key_display(key)},
            "meta": meta, "steps": steps,
        }
