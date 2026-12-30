from __future__ import annotations

import numpy as np

from .alphabet import ALPHA26
from .base import Cipher, check_array, letters, pad_to_multiple, parse_keyword, prepare_trace_text
from .keystream import DeterministicStream

COLUMNS = 12  # columns used when the order is derived from the password


class Transposition(Cipher):
    id = 5
    name = "transposition"
    display_name = "Columnar Transposition"
    description = ("Writes the text into rows under a keyword, then reads the columns in alphabetical order of the keyword. "
                   "Letters are only rearranged, never changed, so letter frequencies stay intact.")
    key_help = "A keyword with at least 2 letters, e.g. ZEBRAS. The alphabetical order of its letters sets the column order."

    def _order(self, key, m) -> np.ndarray:
        o = np.asarray(key, dtype=np.intp)
        if o.ndim != 1 or o.size < 2 or sorted(o.tolist()) != list(range(o.size)):
            raise ValueError("Transposition key must be a permutation of its column numbers.")
        return o

    def encrypt(self, arr, key, m):
        order = self._order(key, m)
        k = order.size
        a = pad_to_multiple(check_array(arr, m), k, m)
        grid = a.reshape(-1, k)
        return grid[:, order].T.reshape(-1).astype(np.uint8)

    def decrypt(self, arr, key, m):
        order = self._order(key, m)
        k = order.size
        a = check_array(arr, m)
        if a.size % k:
            raise ValueError(f"Ciphertext length must be a multiple of the key length ({k}).")
        rows = a.size // k
        grid = np.empty((rows, k), dtype=np.int32)
        grid[:, order] = a.reshape(k, rows).T
        return grid.reshape(-1).astype(np.uint8)

    def key_from_material(self, material, m):
        return np.array(DeterministicStream(material).permutation(COLUMNS), dtype=np.intp)

    def parse_key(self, raw, m=26):
        kw = parse_keyword(raw, m, min_len=2)
        # column read order = columns sorted by keyword letter, ties left-to-right
        return np.array(sorted(range(len(kw)), key=lambda i: (kw[i], i)), dtype=np.intp)

    def key_display(self, key):
        order = [int(x) for x in key]
        return {"column_order": order, "ranks": [order.index(c) + 1 for c in range(len(order))]}

    def trace(self, text, raw_key, mode="encrypt"):
        idx = prepare_trace_text(text, mode)
        order = [int(x) for x in self.parse_key(raw_key, 26)]
        k = len(order)
        kw = parse_keyword(raw_key, 26, min_len=2)
        ranks = [order.index(c) + 1 for c in range(k)]
        notes, steps = [], []
        header = {"keyword": letters(kw), "ranks": ranks, "column_order": order, "columns": k}
        if mode == "encrypt":
            pad = (-len(idx)) % k
            if pad:
                notes.append(f"Padded the text with {pad}×X to fill the last row.")
                idx = idx + [23] * pad
            rows = len(idx) // k
            grid = [idx[r * k:(r + 1) * k] for r in range(rows)]
            out: list[int] = []
            for s, col in enumerate(order):
                column = [grid[r][col] for r in range(rows)]
                out += column
                steps.append({"step": s + 1, "column_index": col, "rank": s + 1,
                              "key_letter": ALPHA26[kw[col]], "column_letters": letters(column),
                              "output_so_far": letters(out)})
            meta = {**header, "grid": [letters(r) for r in grid], "notes": notes}
        else:
            if len(idx) % k:
                raise ValueError(f"Ciphertext length must be a multiple of the key length ({k}).")
            rows = len(idx) // k
            grid = [[0] * k for _ in range(rows)]
            for s, col in enumerate(order):
                chunk = idx[s * rows:(s + 1) * rows]
                for r in range(rows):
                    grid[r][col] = chunk[r]
                steps.append({"step": s + 1, "column_index": col, "rank": s + 1,
                              "key_letter": ALPHA26[kw[col]], "column_letters": letters(chunk),
                              "output_so_far": "".join(letters(g) for g in grid)})
            out = [v for row in grid for v in row]
            meta = {**header, "grid": [letters(r) for r in grid], "notes": notes}
        return self._envelope(mode, letters(idx), letters(out), raw_key, np.array(order), meta, steps)
