from __future__ import annotations

import numpy as np

from .base import Cipher, check_array, letters, parse_keyword, prepare_trace_text, shift_steps
from .alphabet import ALPHA26
from .keystream import DeterministicStream

PRIMER_LENGTH = 8


class Autokey(Cipher):
    id = 4
    name = "autokey"
    display_name = "Autokey"
    description = ("Like Vigenère, but after a short primer keyword the plaintext itself becomes the key. "
                   "Avoids the repeating key, yet is still broken by frequency analysis and known-plaintext.")
    key_help = "A short primer keyword made of letters, e.g. QUEENLY."

    def _key(self, key, m):
        k = np.asarray(key, dtype=np.int32)
        if k.ndim != 1 or k.size == 0 or k.min() < 0 or k.max() >= m:
            raise ValueError("Invalid Autokey primer.")
        return k

    def encrypt(self, arr, key, m):
        a, primer = check_array(arr, m), self._key(key, m)
        stream = np.concatenate([primer, a])[:a.size]      # primer, then the plaintext itself
        return ((a + stream) % m).astype(np.uint8)

    def decrypt(self, arr, key, m):
        """p[i] = c[i] - p[i-k]. Vectorised with an alternating cumulative sum:
        with rows of length k, p_j = c_j - p_{j-1}  =>  p_j = s_j * (sum_{t<=j} s_t c_t - primer),  s_j = (-1)^j."""
        c, primer = check_array(arr, m), self._key(key, m)
        n, k = c.size, primer.size
        if n == 0:
            return c.astype(np.uint8)
        if n * (m - 1) >= 2**31 - 1:
            raise ValueError("Input too large for Autokey.")
        rows = -(-n // k)
        padded = np.zeros(rows * k, dtype=np.int32)
        padded[:n] = c
        grid = padded.reshape(rows, k)
        s = np.where(np.arange(rows) % 2 == 0, 1, -1).astype(np.int32)[:, None]
        q = np.cumsum(s * grid, axis=0, dtype=np.int32) - primer[None, :]
        p = (s * q) % m
        return p.reshape(-1)[:n].astype(np.uint8)

    def key_from_material(self, material, m):
        s = DeterministicStream(material)
        return np.array([s.below(m) for _ in range(PRIMER_LENGTH)], dtype=np.int32)

    def parse_key(self, raw, m=26):
        return np.array(parse_keyword(raw, m), dtype=np.int32)

    def key_display(self, key):
        return {"primer": "".join(ALPHA26[int(i)] for i in key if int(i) < 26), "length": len(key)}

    def trace(self, text, raw_key, mode="encrypt"):
        idx = prepare_trace_text(text, mode)
        primer = [int(x) for x in self.parse_key(raw_key, 26)]
        k = len(primer)
        key_vals, sources, out = [], [], []
        for i, v in enumerate(idx):
            if i < k:
                kv, src = primer[i], "primer"
            else:
                kv = idx[i - k] if mode == "encrypt" else out[i - k]
                src = "plaintext"
            o = (v + kv) % 26 if mode == "encrypt" else (v - kv) % 26
            key_vals.append(kv); sources.append(src); out.append(o)
        steps = shift_steps(idx, key_vals, mode, sources)
        return self._envelope(mode, letters(idx), letters(out), raw_key, primer,
                              {"primer": letters(primer), "key_stream": letters(key_vals)}, steps)
