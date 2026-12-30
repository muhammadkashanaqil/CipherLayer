from __future__ import annotations

import numpy as np

from .base import Cipher, check_array, letters, parse_keyword, prepare_trace_text, shift_steps
from .alphabet import ALPHA26
from .keystream import DeterministicStream

KEY_LENGTH = 16  # symbols derived from the password in file mode


class Vigenere(Cipher):
    id = 1
    name = "vigenere"
    display_name = "Vigenère"
    description = ("Uses a repeating keyword; each key letter shifts the matching plaintext letter. "
                   "Breakable once the key length is found (Kasiski / index of coincidence).")
    key_help = "A keyword made of letters, e.g. LEMON."

    def _key(self, key, m):
        k = np.asarray(key, dtype=np.int32)
        if k.ndim != 1 or k.size == 0 or k.min() < 0 or k.max() >= m:
            raise ValueError("Invalid Vigenère key.")
        return k

    def encrypt(self, arr, key, m):
        a, k = check_array(arr, m), self._key(key, m)
        return ((a + np.resize(k, a.size)) % m).astype(np.uint8)

    def decrypt(self, arr, key, m):
        a, k = check_array(arr, m), self._key(key, m)
        return ((a - np.resize(k, a.size)) % m).astype(np.uint8)

    def key_from_material(self, material, m):
        s = DeterministicStream(material)
        return np.array([s.below(m) for _ in range(KEY_LENGTH)], dtype=np.int32)

    def parse_key(self, raw, m=26):
        return np.array(parse_keyword(raw, m), dtype=np.int32)

    def key_display(self, key):
        return {"keyword": "".join(ALPHA26[int(i)] for i in key if int(i) < 26), "length": len(key)}

    def trace(self, text, raw_key, mode="encrypt"):
        idx = prepare_trace_text(text, mode)
        key = self.parse_key(raw_key, 26)
        kv = [int(key[i % len(key)]) for i in range(len(idx))]
        steps = shift_steps(idx, kv, mode)
        out = [s["output_value"] for s in steps]
        return self._envelope(mode, letters(idx), letters(out), raw_key, key,
                              {"key_letters": letters(key), "key_length": len(key),
                               "repeated_key": letters(kv)}, steps)
