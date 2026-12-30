"""CipherLayer encryption pipeline (Layer 1 classical -> Layer 2 AES-256-GCM).

ENCRYPT
  file bytes -> Base64 (no '=') -> symbols 0-63 -> classical ciphers in the chosen order
  -> [meta_len | meta JSON | classical output] -> AES-256-GCM (header as AAD) -> .clyr

DECRYPT is the exact reverse. The metadata (filename, type, size, per-step lengths) lives
INSIDE the AES layer, so it is both secret and tamper-proof.
"""
from __future__ import annotations

import base64
import binascii
import json
import os
import re
from dataclasses import dataclass

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.ciphers import FILE_CIPHERS, get_cipher
from app.ciphers.alphabet import from_indices, to_indices

from . import kdf
from .container import MAX_SEQUENCE, NONCE_LEN, VERSION, Header, parse_header
from .errors import DecryptionError, InvalidInputError

MAX_FILE_BYTES = 5 * 1024 * 1024                      # upload limit (free-tier RAM)
MAX_CONTAINER_BYTES = MAX_FILE_BYTES * 4 // 3 + 8192  # Base64 expansion + padding + header
MIN_PASSWORD_CHARS = 8
MAX_PASSWORD_CHARS = 256
_MAX_META_BYTES = 64 * 1024


@dataclass
class DecryptedFile:
    data: bytes
    filename: str
    mime: str
    sequence: list[str]


# --------------------------------------------------------------------------- helpers
def sanitize_filename(name: str | None) -> str:
    """Keep only a safe base name (no paths, no control characters, max 255 chars)."""
    name = (name or "").replace("\\", "/").split("/")[-1]
    name = re.sub(r"[\x00-\x1f\x7f]", "", name).strip().strip(".")
    return name[:255] or "file"


def validate_sequence(sequence) -> list[str]:
    if not isinstance(sequence, (list, tuple)) or not sequence:
        raise InvalidInputError("Choose at least one classical cipher.")
    if len(sequence) > MAX_SEQUENCE:
        raise InvalidInputError(f"At most {MAX_SEQUENCE} ciphers can be chained.")
    for name in sequence:
        if name not in FILE_CIPHERS:
            raise InvalidInputError(f"'{name}' is not available for file encryption. Choose from: {', '.join(FILE_CIPHERS)}.")
    return list(sequence)


def _check_password(password, *, for_encrypt: bool) -> str:
    if not isinstance(password, str) or not password:
        raise InvalidInputError("A password is required.")
    if len(password) > MAX_PASSWORD_CHARS:
        raise InvalidInputError(f"Password is too long (max {MAX_PASSWORD_CHARS} characters).")
    if for_encrypt and len(password) < MIN_PASSWORD_CHARS:
        raise InvalidInputError(f"Password must be at least {MIN_PASSWORD_CHARS} characters.")
    return password


def _cipher_keys(master: bytes, sequence: list[str]):
    out = []
    for i, name in enumerate(sequence):
        c = get_cipher(name)
        out.append((c, c.key_from_material(kdf.classical_material(master, i, name), 64)))
    return out


# --------------------------------------------------------------------------- encrypt
def encrypt_file(data: bytes, filename: str | None, password: str, sequence,
                 mime: str | None = None, *, _salt: bytes | None = None,
                 _nonce: bytes | None = None) -> bytes:
    """Encrypt `data` and return the bytes of a .clyr file. (_salt/_nonce are for tests only.)"""
    if not isinstance(data, (bytes, bytearray)):
        raise InvalidInputError("File data must be bytes.")
    if len(data) > MAX_FILE_BYTES:
        raise InvalidInputError(f"File is too large (max {MAX_FILE_BYTES // (1024 * 1024)} MB).")
    password = _check_password(password, for_encrypt=True)
    sequence = validate_sequence(sequence)

    salt = _salt or os.urandom(kdf.SALT_LEN)
    nonce = _nonce or os.urandom(NONCE_LEN)
    master = kdf.derive_master(password, salt)

    # Layer 1: classical ciphers over the Base64 symbols
    b64 = base64.b64encode(bytes(data)).rstrip(b"=")
    arr = to_indices(b64.decode("ascii"), 64)
    lengths = []
    for cipher, key in _cipher_keys(master, sequence):
        lengths.append(int(arr.size))
        arr = cipher.encrypt(arr, key, 64)
    classical = from_indices(arr, 64).encode("ascii")

    # Layer 2: AES-256-GCM over [meta | classical output]
    meta = json.dumps({
        "filename": sanitize_filename(filename),
        "mime": (mime or "application/octet-stream")[:255],
        "size": len(data),
        "lengths": lengths,
    }, separators=(",", ":")).encode("utf-8")
    plaintext = len(meta).to_bytes(4, "big") + meta + classical

    header = Header(VERSION, salt, nonce, tuple(get_cipher(n).id for n in sequence))
    header_bytes = header.pack()
    ciphertext = AESGCM(kdf.aes_key(master)).encrypt(nonce, plaintext, header_bytes)
    return header_bytes + ciphertext


# --------------------------------------------------------------------------- decrypt
def describe_container(blob: bytes) -> dict:
    """Public header info (no password needed): used by the UI to show which ciphers were used."""
    header, _ = parse_header(blob)
    return {"version": header.version, "sequence": header.cipher_names, "size_bytes": len(blob)}


def decrypt_file(blob: bytes, password: str) -> DecryptedFile:
    if len(blob) > MAX_CONTAINER_BYTES:
        raise InvalidInputError("File is too large.")
    password = _check_password(password, for_encrypt=False)
    header, header_len = parse_header(blob)          # InvalidFileFormatError on bad structure
    sequence = header.cipher_names

    master = kdf.derive_master(password, header.salt)
    try:
        plaintext = AESGCM(kdf.aes_key(master)).decrypt(header.nonce, blob[header_len:], blob[:header_len])
    except InvalidTag:
        raise DecryptionError("Wrong password, or the file has been modified or corrupted.") from None

    # From here on the data is authenticated; checks below only guard against a buggy/hostile encryptor.
    try:
        meta_len = int.from_bytes(plaintext[:4], "big")
        if meta_len > _MAX_META_BYTES or 4 + meta_len > len(plaintext):
            raise ValueError("bad meta length")
        meta = json.loads(plaintext[4:4 + meta_len])
        lengths = meta["lengths"]
        size = meta["size"]
        if (not isinstance(lengths, list) or len(lengths) != len(sequence)
                or not all(isinstance(x, int) and x >= 0 for x in lengths)
                or not isinstance(size, int) or size < 0 or size > MAX_FILE_BYTES):
            raise ValueError("bad meta")
        arr = to_indices(plaintext[4 + meta_len:].decode("ascii"), 64)

        keys = _cipher_keys(master, sequence)
        for (cipher, key), length in zip(reversed(keys), reversed(lengths)):
            arr = cipher.decrypt(arr, key, 64)
            if arr.size < length:
                raise ValueError("length mismatch")
            arr = arr[:length]

        b64 = from_indices(arr, 64).encode("ascii")
        data = base64.b64decode(b64 + b"=" * ((-len(b64)) % 4), validate=True)
        if len(data) != size:
            raise ValueError("size mismatch")
        filename = sanitize_filename(str(meta.get("filename", "")))
        mime = str(meta.get("mime", "application/octet-stream"))[:255]
    except (ValueError, KeyError, TypeError, UnicodeDecodeError, binascii.Error):
        raise DecryptionError("The file's contents are corrupted.") from None

    return DecryptedFile(data=data, filename=filename, mime=mime, sequence=sequence)
