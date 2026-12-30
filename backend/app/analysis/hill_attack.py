"""Known-plaintext attack on the Hill cipher.

Encryption is linear:  C = K * P (mod 26), where the columns of P / C are blocks.
With n known plaintext blocks whose matrix P is invertible, the key is simply K = C * P^-1.
"""
from __future__ import annotations

from itertools import combinations

import numpy as np

from app.ciphers.mathutil import mat_det_mod, mat_inv_mod

from .common import clean_letters, letters

MAX_ATTEMPTS = 500
MAX_BLOCKS_CONSIDERED = 14


def _hill_apply(blocks: np.ndarray, K: np.ndarray) -> np.ndarray:
    return (blocks @ K.T) % 26


def _solve_mod_prime(P_blocks: np.ndarray, C_blocks: np.ndarray, p: int):
    """Gauss-Jordan over GF(p): find K with  P_blocks @ K.T = C_blocks  (mod p). None if rank-deficient."""
    b, n = P_blocks.shape
    A = np.concatenate([P_blocks % p, C_blocks % p], axis=1).astype(np.int64)
    for col in range(n):
        piv = next((r for r in range(col, b) if A[r, col] % p), None)
        if piv is None:
            return None
        A[[col, piv]] = A[[piv, col]]
        A[col] = (A[col] * pow(int(A[col, col]), -1, p)) % p
        for r in range(b):
            if r != col and A[r, col]:
                A[r] = (A[r] - A[r, col] * A[col]) % p
    return A[:n, n:].T % p


def _solve_crt(P_blocks: np.ndarray, C_blocks: np.ndarray, limit: int = 200):
    """Solve mod 2 and mod 13 separately (26 = 2 x 13) from ALL blocks, then combine with the CRT."""
    K2 = _solve_mod_prime(P_blocks[:limit], C_blocks[:limit], 2)
    K13 = _solve_mod_prime(P_blocks[:limit], C_blocks[:limit], 13)
    if K2 is None or K13 is None:
        return None
    return (13 * K2 + 14 * K13) % 26        # = K2 (mod 2) and K13 (mod 13)


def hill_known_plaintext(known_plaintext: str, known_ciphertext: str, block_size: int,
                         target_ciphertext: str | None = None) -> dict:
    n = block_size
    if n not in (2, 3, 4):
        raise ValueError("Block size must be 2, 3 or 4.")
    p = clean_letters(known_plaintext, min_len=n * n, what="Known plaintext")
    c = clean_letters(known_ciphertext, min_len=n * n, what="Known ciphertext")
    if len(p) != len(c):
        raise ValueError(f"Known plaintext ({len(p)} letters) and ciphertext ({len(c)} letters) must be the same length.")
    blocks = len(p) // n
    P_blocks = p[:blocks * n].reshape(blocks, n)
    C_blocks = c[:blocks * n].reshape(blocks, n)

    def finish(K, Kinv, method, extra):
        result = {
            "found": True, "block_size": n, "blocks_available": blocks, "method": method,
            "key_matrix": K.tolist(), "key_letters": letters(K.reshape(-1)),
            "inverse_key_matrix": Kinv.tolist(), "determinant_mod_26": mat_det_mod(K, 26),
            "verified_on_blocks": blocks, "working": extra,
        }
        if target_ciphertext:
            t = clean_letters(target_ciphertext, min_len=n, what="Target ciphertext")
            if len(t) % n:
                raise ValueError(f"Target ciphertext length must be a multiple of {n}.")
            result["target_plaintext"] = letters(_hill_apply(t.reshape(-1, n), Kinv).reshape(-1))
        return result

    # Method 1 (textbook): n known blocks whose matrix P is invertible mod 26  ->  K = C * P^-1
    attempts = 0
    for subset in combinations(range(min(blocks, MAX_BLOCKS_CONSIDERED)), n):
        attempts += 1
        if attempts > MAX_ATTEMPTS:
            break
        Pm, Cm = P_blocks[list(subset)].T, C_blocks[list(subset)].T
        try:
            Pinv = mat_inv_mod(Pm, 26)
        except ValueError:
            continue
        K = (Cm @ Pinv) % 26
        try:
            Kinv = mat_inv_mod(K, 26)
        except ValueError:
            continue
        if not np.array_equal(_hill_apply(P_blocks, K), C_blocks):
            continue
        return finish(K, Kinv, "inverse", {
            "formula": "K = C × P⁻¹ (mod 26)", "blocks_used": list(subset),
            "plaintext_matrix_P": Pm.tolist(), "ciphertext_matrix_C": Cm.tolist(),
            "determinant_of_P_mod_26": mat_det_mod(Pm, 26), "P_inverse": Pinv.tolist()})

    # Method 2 (fallback): no single block set is invertible mod 26, so use every block and solve
    # modulo 2 and modulo 13 separately, then recombine with the Chinese Remainder Theorem.
    K = _solve_crt(P_blocks, C_blocks)
    if K is not None:
        try:
            Kinv = mat_inv_mod(K, 26)
        except ValueError:
            Kinv = None
        if Kinv is not None and np.array_equal(_hill_apply(P_blocks, K), C_blocks):
            return finish(K, Kinv, "crt", {
                "formula": "Solve K·P = C separately mod 2 and mod 13, then combine: K = 13·K₂ + 14·K₁₃ (mod 26)",
                "reason": "No set of known blocks was invertible mod 26 on its own."})

    return {
        "found": False, "block_size": n, "blocks_available": blocks, "attempts": attempts,
        "message": ("No Hill key of this block size is consistent with the pair. Either the block size is wrong, "
                    "the texts are not aligned from the start of a block, the cipher is not Hill, or the known "
                    "known text is too short or too repetitive to pin the key down (supply more known text)."),
    }
