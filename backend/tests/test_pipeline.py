import hashlib
import itertools
import os
import random
import time

import pytest

from app.ciphers import FILE_CIPHERS
from app.core import (CipherLayerError, DecryptionError, InvalidFileFormatError, InvalidInputError,
                      MAX_FILE_BYTES, decrypt_file, describe_container, encrypt_file)
from app.core import kdf
from app.core.pipeline import sanitize_filename

PW = "correct horse battery"
ALL = list(FILE_CIPHERS)


@pytest.fixture(autouse=True)
def fast_kdf(request, monkeypatch):
    """Use cheap scrypt for most tests; tests marked `realkdf` use production parameters."""
    if request.node.get_closest_marker("realkdf"):
        return
    monkeypatch.setattr(kdf, "SCRYPT_N", 2 ** 10)


def roundtrip(data, seq, pw=PW, name="f.bin", mime=None):
    blob = encrypt_file(data, name, pw, seq, mime)
    return blob, decrypt_file(blob, pw)


# ------------------------------------------------------------------ round trips
@pytest.mark.parametrize("seq", [[c] for c in ALL])
@pytest.mark.parametrize("size", [0, 1, 2, 3, 4, 5, 100, 4097])
def test_single_cipher_roundtrip(seq, size):
    data = os.urandom(size)
    _, res = roundtrip(data, seq)
    assert res.data == data and res.sequence == seq


def test_all_orderings_of_all_five():
    data = os.urandom(1000)
    for seq in itertools.permutations(ALL):
        _, res = roundtrip(data, list(seq))
        assert res.data == data


def test_random_sequences_with_repeats():
    rnd = random.Random(7)
    for _ in range(25):
        seq = [rnd.choice(ALL) for _ in range(rnd.randint(1, 8))]
        data = os.urandom(rnd.randint(0, 3000))
        _, res = roundtrip(data, seq)
        assert res.data == data and res.sequence == seq


def test_metadata_preserved_and_unicode():
    data = b"%PDF-1.7 fake"
    _, res = roundtrip(data, ALL, pw="pässwörd-密码-🔐", name="Résumé 简历.pdf", mime="application/pdf")
    assert res.filename == "Résumé 简历.pdf" and res.mime == "application/pdf"


def test_password_unicode_normalisation():
    blob = encrypt_file(b"x", "a", "e\u0301e\u0301e\u0301e\u0301e\u0301e\u0301e\u0301e\u0301", ["vigenere"])  # decomposed é
    assert decrypt_file(blob, "\u00e9" * 8).data == b"x"                                                      # precomposed é


# ------------------------------------------------------------------ security properties
def test_wrong_password_fails():
    blob = encrypt_file(b"secret data", "s.txt", PW, ALL)
    with pytest.raises(DecryptionError):
        decrypt_file(blob, PW + "x")
    with pytest.raises(DecryptionError):
        decrypt_file(blob, PW.upper())


def test_every_single_bit_flip_is_rejected():
    """No modification of ANY byte (header, salt, nonce, ciphertext, tag) may yield data."""
    blob = encrypt_file(b"tamper me please", "t.txt", PW, ["hill", "vigenere"])
    for pos in range(len(blob)):
        bad = bytearray(blob)
        bad[pos] ^= 0x01
        with pytest.raises(CipherLayerError):
            decrypt_file(bytes(bad), PW)


def test_truncation_and_garbage():
    blob = encrypt_file(b"abc", "a", PW, ["autokey"])
    for cut in (0, 3, 10, 33, len(blob) - 1, len(blob) - 16):
        with pytest.raises(CipherLayerError):
            decrypt_file(blob[:cut], PW)
    with pytest.raises(InvalidFileFormatError):
        decrypt_file(os.urandom(500), PW)
    with pytest.raises(CipherLayerError):
        decrypt_file(blob + b"extra", PW)


def test_encryptions_differ_each_time():
    a = encrypt_file(b"same", "f", PW, ALL)
    b = encrypt_file(b"same", "f", PW, ALL)
    assert a != b
    assert a[5:21] != b[5:21] and a[21:33] != b[21:33]      # salt and nonce


def test_ciphertext_hides_content_and_metadata():
    data = b"TOP-SECRET-MARKER " * 500
    blob = encrypt_file(data, "very-secret-name.txt", PW, ALL)
    assert b"TOP-SECRET" not in blob and b"very-secret-name" not in blob
    import base64
    assert base64.b64encode(b"TOP-SECRET-MARKER")[:12] not in blob


def test_header_is_readable_without_password():
    blob = encrypt_file(b"x", "f", PW, ["playfair", "hill"])
    info = describe_container(blob)
    assert info["sequence"] == ["playfair", "hill"] and info["version"] == 1


# ------------------------------------------------------------------ validation
def test_input_validation():
    with pytest.raises(InvalidInputError):
        encrypt_file(b"x", "f", "short", ALL)
    with pytest.raises(InvalidInputError):
        encrypt_file(b"x", "f", PW, [])
    with pytest.raises(InvalidInputError):
        encrypt_file(b"x", "f", PW, ["caesar"])
    with pytest.raises(InvalidInputError):
        encrypt_file(b"x", "f", PW, ["nope"])
    with pytest.raises(InvalidInputError):
        encrypt_file(b"x", "f", PW, ["hill"] * 11)
    with pytest.raises(InvalidInputError):
        encrypt_file(b"x" * (MAX_FILE_BYTES + 1), "f", PW, ["hill"])
    with pytest.raises(InvalidInputError):
        encrypt_file(b"x", "f", "p" * 300, ["hill"])
    with pytest.raises(InvalidInputError):
        decrypt_file(b"x", "")


def test_filename_sanitising():
    assert sanitize_filename("../../etc/passwd") == "passwd"
    assert sanitize_filename("C:\\Users\\me\\doc.pdf") == "doc.pdf"
    assert sanitize_filename("") == "file" and sanitize_filename(None) == "file"
    assert sanitize_filename("a\x00b\nc.txt") == "abc.txt"
    assert len(sanitize_filename("x" * 1000)) == 255
    assert sanitize_filename("..") == "file"


# ------------------------------------------------------------------ real parameters
@pytest.mark.realkdf
def test_golden_vector_format_is_stable():
    """If this fails you changed the file format or key derivation; bump VERSION on purpose."""
    blob = encrypt_file(b"CipherLayer golden test file\n" * 5, "golden.txt", PW, ALL,
                        mime="text/plain", _salt=bytes(range(16)), _nonce=bytes(range(100, 112)))
    assert len(blob) == 351
    assert hashlib.sha256(blob).hexdigest() == "432526368aef5d8524d270cb05e89ae260e3f9edc3ef63246dc45c53dbd7f800"
    assert decrypt_file(blob, PW).data == b"CipherLayer golden test file\n" * 5


@pytest.mark.realkdf
def test_production_kdf_roundtrip_and_cost():
    t0 = time.perf_counter()
    blob = encrypt_file(b"data", "f", PW, ALL)
    one = time.perf_counter() - t0
    assert decrypt_file(blob, PW).data == b"data"
    assert one > 0.01          # scrypt is intentionally slow


@pytest.mark.realkdf
def test_5mb_file_performance():
    data = os.urandom(MAX_FILE_BYTES)
    t0 = time.perf_counter()
    blob = encrypt_file(data, "big.bin", PW, ALL)
    res = decrypt_file(blob, PW)
    elapsed = time.perf_counter() - t0
    assert res.data == data
    assert elapsed < 30, f"took {elapsed:.1f}s"
    print(f"\n5 MB with 5 ciphers: {elapsed:.2f}s total, container {len(blob)/1e6:.2f} MB")
