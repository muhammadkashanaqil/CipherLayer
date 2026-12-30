"""Password -> keys.

One password goes through scrypt (slow, memory-hard, defeats GPU brute force) to give a
32-byte master secret. HKDF-SHA256 then expands that master secret into independent
sub-keys, one for AES and one for every classical cipher position. Using a different
HKDF label per purpose means no two keys are related.
"""
from __future__ import annotations

import unicodedata

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt

# Container format version 1 uses exactly these parameters (~32 MB RAM, ~0.1 s).
SCRYPT_N = 2 ** 15
SCRYPT_R = 8
SCRYPT_P = 1
SALT_LEN = 16
MASTER_LEN = 32


def password_bytes(password: str) -> bytes:
    """NFKC-normalise so the same password typed on different devices gives the same bytes."""
    return unicodedata.normalize("NFKC", password).encode("utf-8")


def derive_master(password: str, salt: bytes) -> bytes:
    kdf = Scrypt(salt=salt, length=MASTER_LEN, n=SCRYPT_N, r=SCRYPT_R, p=SCRYPT_P)
    return kdf.derive(password_bytes(password))


def subkey(master: bytes, label: str, length: int = 32) -> bytes:
    return HKDF(algorithm=hashes.SHA256(), length=length, salt=None,
                info=label.encode("utf-8")).derive(master)


def aes_key(master: bytes) -> bytes:
    return subkey(master, "clyr/v1/aes-256-gcm", 32)


def classical_material(master: bytes, position: int, cipher_name: str) -> bytes:
    """Key material for the cipher at `position` in the sequence (position keeps duplicates independent)."""
    return subkey(master, f"clyr/v1/classical/{position}/{cipher_name}", 64)
