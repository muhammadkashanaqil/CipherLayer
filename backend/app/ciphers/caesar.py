from __future__ import annotations

import numpy as np

from .alphabet import ALPHA26, from_indices
from .base import Cipher, check_array, letters, prepare_trace_text, shift_steps
from .keystream import DeterministicStream


class Caesar(Cipher):
    id = 6
    name = "caesar"
    display_name = "Caesar"
    description = "Shifts every letter by the same fixed amount. Only 26 possible keys, so it is trivial to brute-force."
    key_help = "A number 0-25 or a single letter (A=0, B=1, ...)."

    def encrypt(self, arr, key, m):
        a = check_array(arr, m)
        return ((a + int(key)) % m).astype(np.uint8)

    def decrypt(self, arr, key, m):
        a = check_array(arr, m)
        return ((a - int(key)) % m).astype(np.uint8)

    def key_from_material(self, material, m):
        return DeterministicStream(material).below(m)

    def parse_key(self, raw, m=26):
        raw = raw.strip()
        if raw.isdigit():
            return int(raw) % m
        if len(raw) == 1 and raw.upper() in ALPHA26:
            return ALPHA26.index(raw.upper())
        raise ValueError("Caesar key must be a number or a single letter.")

    def key_display(self, key):
        return {"shift": int(key), "letter": ALPHA26[int(key) % 26]}

    def trace(self, text, raw_key, mode="encrypt"):
        idx = prepare_trace_text(text, mode)
        key = self.parse_key(raw_key, 26)
        steps = shift_steps(idx, [key] * len(idx), mode)
        out = [s["output_value"] for s in steps]
        return self._envelope(mode, letters(idx), letters(out), raw_key, key,
                              {"shift": key}, steps)
