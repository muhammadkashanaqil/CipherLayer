"""The .clyr container header.

    offset  size  field
    0       4     magic  b"CLYR"
    4       1     format version (1)
    5       16    scrypt salt
    21      12    AES-GCM nonce
    33      1     N = number of classical ciphers
    34      N     cipher ids, in encryption order
    34+N    ...   AES-GCM ciphertext followed by the 16-byte tag

The whole header is passed to AES-GCM as "additional authenticated data": it is not
encrypted (the cipher list is not secret, Kerckhoffs's principle) but any change to it
makes decryption fail.
"""
from __future__ import annotations

from dataclasses import dataclass

from app.ciphers import FILE_CIPHERS, get_cipher_by_id

from .errors import InvalidFileFormatError
from .kdf import SALT_LEN

MAGIC = b"CLYR"
VERSION = 1
NONCE_LEN = 12
TAG_LEN = 16
MAX_SEQUENCE = 10
_FIXED = len(MAGIC) + 1 + SALT_LEN + NONCE_LEN + 1


@dataclass(frozen=True)
class Header:
    version: int
    salt: bytes
    nonce: bytes
    cipher_ids: tuple[int, ...]

    def pack(self) -> bytes:
        return (MAGIC + bytes([self.version]) + self.salt + self.nonce
                + bytes([len(self.cipher_ids)]) + bytes(self.cipher_ids))

    @property
    def cipher_names(self) -> list[str]:
        return [get_cipher_by_id(i).name for i in self.cipher_ids]


def parse_header(blob: bytes) -> tuple[Header, int]:
    """Return (header, header_length). Raises InvalidFileFormatError on anything odd."""
    if len(blob) < _FIXED + 1 + TAG_LEN:
        raise InvalidFileFormatError("File is too small to be a CipherLayer (.clyr) file.")
    if blob[:4] != MAGIC:
        raise InvalidFileFormatError("This is not a CipherLayer (.clyr) file.")
    version = blob[4]
    if version != VERSION:
        raise InvalidFileFormatError(f"Unsupported file format version {version}.")
    salt = blob[5:5 + SALT_LEN]
    nonce = blob[5 + SALT_LEN:5 + SALT_LEN + NONCE_LEN]
    n = blob[_FIXED - 1]
    if not 1 <= n <= MAX_SEQUENCE:
        raise InvalidFileFormatError("Corrupted header (bad cipher count).")
    end = _FIXED + n
    if len(blob) < end + TAG_LEN:
        raise InvalidFileFormatError("File is truncated.")
    ids = tuple(blob[_FIXED:end])
    for cid in ids:
        try:
            if get_cipher_by_id(cid).name not in FILE_CIPHERS:
                raise ValueError
        except ValueError:
            raise InvalidFileFormatError("Corrupted header (unknown cipher id).") from None
    return Header(version, salt, nonce, ids), end
