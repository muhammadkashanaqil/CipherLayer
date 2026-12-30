from __future__ import annotations

import numpy as np

from .alphabet import ALPHA26
from .base import Cipher, check_array, letters, pad_to_multiple, parse_keyword, prepare_trace_text
from .keystream import DeterministicStream
from .mathutil import mat_det_mod, mat_inv_mod, modinv

BLOCK = 3  # block size used when the key is derived from the password


def _validate(key, m) -> np.ndarray:
    K = np.asarray(key, dtype=np.int64)
    if K.ndim != 2 or K.shape[0] != K.shape[1] or not (2 <= K.shape[0] <= 4):
        raise ValueError("Hill key must be a square matrix of size 2, 3 or 4.")
    if K.min() < 0 or K.max() >= m:
        raise ValueError(f"Hill key entries must be in [0, {m}).")
    mat_inv_mod(K, m)  # raises if not invertible
    return K


class Hill(Cipher):
    id = 3
    name = "hill"
    display_name = "Hill"
    description = ("Multiplies blocks of letters by a key matrix modulo the alphabet size. "
                   "Strong against frequency analysis, but linear: a few known plaintext blocks reveal the key.")
    key_help = "Letters that fill a square matrix row by row: 4 letters (2x2) or 9 letters (3x3), e.g. GYBNQKURP. The matrix must be invertible mod 26."

    def _linear(self, a, M, m):
        n = M.shape[0]
        blocks = a.reshape(-1, n)
        return ((blocks @ M.T) % m).reshape(-1).astype(np.uint8)

    def encrypt(self, arr, key, m):
        K = _validate(key, m)
        a = pad_to_multiple(check_array(arr, m), K.shape[0], m)
        return self._linear(a, K, m)

    def decrypt(self, arr, key, m):
        K = _validate(key, m)
        a = check_array(arr, m)
        if a.size % K.shape[0]:
            raise ValueError("Hill ciphertext length must be a multiple of the block size.")
        return self._linear(a, mat_inv_mod(K, m), m)

    def key_from_material(self, material, m):
        s = DeterministicStream(material)
        while True:
            K = np.array([[s.below(m) for _ in range(BLOCK)] for _ in range(BLOCK)], dtype=np.int64)
            try:
                mat_inv_mod(K, m)
                return K
            except ValueError:
                continue

    def parse_key(self, raw, m=26):
        vals = parse_keyword(raw, m)
        n = int(round(len(vals) ** 0.5))
        if n * n != len(vals) or not (2 <= n <= 4):
            raise ValueError("Hill key needs 4, 9 or 16 letters (a 2x2, 3x3 or 4x4 matrix).")
        K = np.array(vals, dtype=np.int64).reshape(n, n)
        det = mat_det_mod(K, m)
        try:
            mat_inv_mod(K, m)
        except ValueError:
            raise ValueError(f"This key matrix is not invertible mod {m} (determinant {det}). "
                             f"The determinant must share no factor with {m}.") from None
        return K

    def key_display(self, key):
        return {"matrix": np.asarray(key).tolist()}

    def trace(self, text, raw_key, mode="encrypt"):
        idx = prepare_trace_text(text, mode)
        K = self.parse_key(raw_key, 26)
        n = K.shape[0]
        Kinv = mat_inv_mod(K, 26)
        M = K if mode == "encrypt" else Kinv
        notes = []
        pad = (-len(idx)) % n
        if pad:
            if mode == "decrypt":
                raise ValueError(f"Hill ciphertext length must be a multiple of {n}.")
            idx = idx + [23] * pad
            notes.append(f"Padded the text with {pad}×X so it fills whole blocks of {n}.")
        steps, out = [], []
        for b in range(0, len(idx), n):
            vec = idx[b:b + n]
            comps, res = [], []
            for r in range(n):
                terms = " + ".join(f"{int(M[r][c])}×{vec[c]}" for c in range(n))
                total = sum(int(M[r][c]) * vec[c] for c in range(n))
                comps.append(f"{terms} = {total} mod 26 = {total % 26}")
                res.append(total % 26)
            steps.append({
                "block_index": b // n,
                "input_chars": letters(vec), "input_vector": vec,
                "computations": comps,
                "output_vector": res, "output_chars": letters(res),
            })
            out += res
        det = mat_det_mod(K, 26)
        return self._envelope(
            mode, letters(idx), letters(out), raw_key, K,
            {"block_size": n, "matrix": K.tolist(), "inverse_matrix": Kinv.tolist(),
             "determinant_mod_26": det, "determinant_inverse": modinv(det, 26),
             "matrix_used": M.tolist(), "notes": notes},
            steps)
