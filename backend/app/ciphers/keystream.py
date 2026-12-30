"""Deterministic, unbiased random choices derived from key material.

Phase 2 feeds this with an HKDF-derived sub-key, so the same password always
produces the same Playfair grid / Hill matrix / transposition order.
SHA-256 in counter mode expands the seed to as many bytes as needed.
"""
from __future__ import annotations

import hashlib


class DeterministicStream:
    def __init__(self, seed: bytes):
        if not seed:
            raise ValueError("Key material must not be empty.")
        self._seed = bytes(seed)
        self._counter = 0
        self._buf = b""
        self._pos = 0

    def _refill(self) -> None:
        self._buf = hashlib.sha256(self._seed + self._counter.to_bytes(8, "big")).digest()
        self._counter += 1
        self._pos = 0

    def next_bytes(self, n: int) -> bytes:
        out = bytearray()
        while len(out) < n:
            if self._pos >= len(self._buf):
                self._refill()
            take = min(n - len(out), len(self._buf) - self._pos)
            out += self._buf[self._pos:self._pos + take]
            self._pos += take
        return bytes(out)

    def below(self, n: int) -> int:
        """Uniform integer in [0, n) using rejection sampling (no modulo bias)."""
        if n <= 0:
            raise ValueError("n must be positive")
        if n == 1:
            return 0
        limit = 65536 - (65536 % n)
        while True:
            v = int.from_bytes(self.next_bytes(2), "big")
            if v < limit:
                return v % n

    def permutation(self, n: int) -> list[int]:
        """Fisher-Yates shuffle of range(n)."""
        items = list(range(n))
        for i in range(n - 1, 0, -1):
            j = self.below(i + 1)
            items[i], items[j] = items[j], items[i]
        return items
