"""Small modular-arithmetic helpers (used by Hill now, and by the Phase 4 Hill attack)."""
from __future__ import annotations

from math import gcd

import numpy as np


def modinv(a: int, m: int) -> int:
    a %= m
    if gcd(a, m) != 1:
        raise ValueError(f"{a} has no inverse modulo {m} (gcd is {gcd(a, m)}).")
    return pow(a, -1, m)


def det_int(M: list[list[int]]) -> int:
    """Exact integer determinant by Laplace expansion (fine for n <= 4)."""
    n = len(M)
    if n == 1:
        return M[0][0]
    if n == 2:
        return M[0][0] * M[1][1] - M[0][1] * M[1][0]
    total = 0
    for j in range(n):
        minor = [row[:j] + row[j + 1:] for row in M[1:]]
        total += (-1) ** j * M[0][j] * det_int(minor)
    return total


def mat_det_mod(K, m: int) -> int:
    return det_int([[int(x) for x in row] for row in np.asarray(K).tolist()]) % m


def mat_inv_mod(K, m: int) -> np.ndarray:
    """Inverse of a square matrix modulo m via the adjugate. Raises if not invertible."""
    M = [[int(x) for x in row] for row in np.asarray(K).tolist()]
    n = len(M)
    if n < 2 or any(len(r) != n for r in M):
        raise ValueError("Matrix must be square with size >= 2.")
    dinv = modinv(det_int(M) % m, m)
    adj = [[0] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            minor = [r[:j] + r[j + 1:] for k, r in enumerate(M) if k != i]
            adj[j][i] = (-1) ** (i + j) * det_int(minor)  # transpose of cofactor matrix
    return np.array([[(adj[i][j] * dinv) % m for j in range(n)] for i in range(n)], dtype=np.int64)
