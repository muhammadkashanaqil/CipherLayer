"""Classical cipher engine for CipherLayer.

Usage:
    from app.ciphers import get_cipher
    c = get_cipher("vigenere")
    key = c.key_from_material(b"...derived bytes...", 64)
    ct = c.encrypt(arr, key, 64)
"""
from .autokey import Autokey
from .base import MAX_TRACE_CHARS, Cipher
from .caesar import Caesar
from .hill import Hill
from .playfair import Playfair
from .transposition import Transposition
from .vigenere import Vigenere

CIPHERS: dict[str, Cipher] = {c.name: c for c in (
    Vigenere(), Playfair(), Hill(), Autokey(), Transposition(), Caesar())}

# Ciphers allowed in the file-encryption sequence (the five from the proposal)
FILE_CIPHERS = ("vigenere", "playfair", "hill", "autokey", "transposition")

_BY_ID = {c.id: c for c in CIPHERS.values()}


def get_cipher(name: str) -> Cipher:
    try:
        return CIPHERS[name]
    except KeyError:
        raise ValueError(f"Unknown cipher '{name}'.") from None


def get_cipher_by_id(cipher_id: int) -> Cipher:
    try:
        return _BY_ID[cipher_id]
    except KeyError:
        raise ValueError(f"Unknown cipher id {cipher_id}.") from None


__all__ = ["CIPHERS", "FILE_CIPHERS", "Cipher", "MAX_TRACE_CHARS", "get_cipher", "get_cipher_by_id"]
