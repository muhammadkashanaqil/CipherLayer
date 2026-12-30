"""Playfair cipher in two flavours.

* m = 26  -> the traditional 5x5 cipher (I/J merged, 'X' inserted between double letters,
             final odd letter padded with 'X'). This is lossy by design (J->I, extra X's),
             so it is only used for the Visualizer / Lab.
* m = 64  -> an 8x8 grid over the Base64 alphabet using a *reversible* rule set: identical
             letters in a pair fall under the "same row" rule and simply shift right, so
             no filler letters are needed and every byte survives a round trip.

Speed: all 26x26 (or 64x64) pair results are precomputed once, then a whole file is
processed with a single NumPy table lookup.
"""
from __future__ import annotations

import numpy as np

from .alphabet import ALPHA26, ALPHA64, alphabet_for
from .base import Cipher, check_array, letters, pad_to_multiple, parse_keyword, prepare_trace_text
from .keystream import DeterministicStream

I_IDX, J_IDX, X_IDX, Q_IDX = 8, 9, 23, 16


def _geometry(m: int) -> tuple[int, int]:
    """(grid side, alphabet size)"""
    if m == 26:
        return 5, 26
    if m == 64:
        return 8, 64
    raise ValueError("Unsupported modulus for Playfair.")


def _positions(grid: list[int], side: int, m: int) -> dict[int, tuple[int, int]]:
    pos = {sym: divmod(i, side) for i, sym in enumerate(grid)}
    if m == 26:
        pos[J_IDX] = pos[I_IDX]          # J shares I's cell
    return pos


def _pair_op(a, b, grid, pos, side, sign):
    ra, ca = pos[a]
    rb, cb = pos[b]
    if ra == rb:
        rule = "same row"
        a2 = grid[ra * side + (ca + sign) % side]
        b2 = grid[rb * side + (cb + sign) % side]
    elif ca == cb:
        rule = "same column"
        a2 = grid[((ra + sign) % side) * side + ca]
        b2 = grid[((rb + sign) % side) * side + cb]
    else:
        rule = "rectangle"
        a2 = grid[ra * side + cb]
        b2 = grid[rb * side + ca]
    return a2, b2, rule


def prepare_digraphs(idx: list[int], notes: list[str] | None = None) -> list[int]:
    """Traditional Playfair preparation (text mode only)."""
    notes = notes if notes is not None else []
    letters_ = [I_IDX if x == J_IDX else x for x in idx]
    if any(x == J_IDX for x in idx):
        notes.append("Every J was replaced by I (the 5x5 grid has only one cell for I/J).")
    out, i, n = [], 0, len(letters_)
    while i < n:
        a = letters_[i]
        if i + 1 < n and letters_[i + 1] != a:
            out += [a, letters_[i + 1]]
            i += 2
        else:
            filler = X_IDX if a != X_IDX else Q_IDX
            if i + 1 < n:
                notes.append(f"Double letter {ALPHA26[a]}{ALPHA26[a]}: inserted {ALPHA26[filler]} between them.")
            else:
                notes.append(f"Odd length: padded the final letter with {ALPHA26[filler]}.")
            out += [a, filler]
            i += 1
    return out


class Playfair(Cipher):
    id = 2
    name = "playfair"
    display_name = "Playfair"
    description = ("Encrypts pairs of letters using a keyword-filled grid (same row, same column or rectangle rule). "
                   "Hides single-letter frequencies, but digraph frequencies still leak.")
    key_help = "A keyword made of letters, e.g. MONARCHY. The grid is built from it (J is merged into I)."

    # ---- table helpers -------------------------------------------------
    def _tables(self, grid, m, sign):
        side, A = _geometry(m)
        grid = [int(g) for g in grid]
        if sorted(grid) != sorted(set(grid)) or len(grid) != side * side:
            raise ValueError("Invalid Playfair grid.")
        pos = _positions(grid, side, m)
        T0 = np.zeros((A, A), dtype=np.uint8)
        T1 = np.zeros((A, A), dtype=np.uint8)
        for a in range(A):
            for b in range(A):
                T0[a, b], T1[a, b], _ = _pair_op(a, b, grid, pos, side, sign)
        return T0, T1

    def _apply(self, a, grid, m, sign):
        T0, T1 = self._tables(grid, m, sign)
        pairs = a.reshape(-1, 2)
        out = np.empty(pairs.shape, dtype=np.uint8)
        out[:, 0] = T0[pairs[:, 0], pairs[:, 1]]
        out[:, 1] = T1[pairs[:, 0], pairs[:, 1]]
        return out.reshape(-1)

    # ---- Cipher API ----------------------------------------------------
    def encrypt(self, arr, key, m):
        a = check_array(arr, m)
        if m == 26:
            a = np.array(prepare_digraphs(a.tolist()), dtype=np.int32)
        else:
            a = pad_to_multiple(a, 2, m)
        return self._apply(a, key, m, +1)

    def decrypt(self, arr, key, m):
        a = check_array(arr, m)
        if a.size % 2:
            raise ValueError("Playfair ciphertext must have an even length.")
        return self._apply(a, key, m, -1)

    def key_from_material(self, material, m):
        side, A = _geometry(m)
        symbols = [i for i in range(A) if not (m == 26 and i == J_IDX)]
        perm = DeterministicStream(material).permutation(len(symbols))
        return [symbols[i] for i in perm]

    def parse_key(self, raw, m=26):
        if m != 26:
            raise ValueError("Playfair file-mode grids are derived from the password, not typed.")
        kw = [I_IDX if x == J_IDX else x for x in parse_keyword(raw, m)]
        grid: list[int] = []
        for x in kw + [i for i in range(26) if i != J_IDX]:
            if x not in grid:
                grid.append(x)
        return grid

    def key_display(self, key):
        n = 5 if len(key) == 25 else 8
        alpha = ALPHA26 if n == 5 else ALPHA64
        return {"grid": ["".join(alpha[key[r * n + c]] for c in range(n)) for r in range(n)]}

    def trace(self, text, raw_key, mode="encrypt"):
        idx = prepare_trace_text(text, mode)
        grid = self.parse_key(raw_key, 26)
        pos = _positions(grid, 5, 26)
        notes: list[str] = []
        if mode == "encrypt":
            pairs_in = prepare_digraphs(idx, notes)
            sign = 1
        else:
            if len(idx) % 2:
                raise ValueError("Playfair ciphertext must have an even number of letters.")
            pairs_in, sign = idx, -1
        steps, out = [], []
        for p in range(0, len(pairs_in), 2):
            a, b = pairs_in[p], pairs_in[p + 1]
            a2, b2, rule = _pair_op(a, b, grid, pos, 5, sign)
            (ra, ca), (rb, cb) = pos[a], pos[b]
            if rule == "same row":
                how = f"shift each letter {'right' if sign == 1 else 'left'} by one"
            elif rule == "same column":
                how = f"shift each letter {'down' if sign == 1 else 'up'} by one"
            else:
                how = "swap columns: each letter takes the column of the other"
            steps.append({
                "pair_index": p // 2,
                "input_pair": ALPHA26[a] + ALPHA26[b],
                "positions": [[ra, ca], [rb, cb]],
                "rule": rule,
                "explanation": f"{ALPHA26[a]}{ALPHA26[b]}: {rule} → {how}",
                "output_pair": ALPHA26[a2] + ALPHA26[b2],
            })
            out += [a2, b2]
        return self._envelope(
            mode, letters(idx), letters(out), raw_key, grid,
            {"grid": self.key_display(grid)["grid"], "prepared_text": letters(pairs_in),
             "digraphs": [letters(pairs_in[i:i + 2]) for i in range(0, len(pairs_in), 2)],
             "notes": notes},
            steps)
