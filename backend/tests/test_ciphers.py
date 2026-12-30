import time

import numpy as np
import pytest

from app.ciphers import CIPHERS, FILE_CIPHERS, get_cipher, get_cipher_by_id
from app.ciphers.alphabet import from_indices, to_indices
from app.ciphers.mathutil import mat_inv_mod

rng = np.random.default_rng(12345)


def enc_text(name, text, raw_key):
    c = get_cipher(name)
    key = c.parse_key(raw_key, 26)
    return from_indices(c.encrypt(to_indices(text, 26), key, 26), 26)


def dec_text(name, text, raw_key):
    c = get_cipher(name)
    key = c.parse_key(raw_key, 26)
    return from_indices(c.decrypt(to_indices(text, 26), key, 26), 26)


# ---------------------------------------------------------------- known answers
def test_caesar_known():
    assert enc_text("caesar", "HELLO", "3") == "KHOOR"
    assert dec_text("caesar", "KHOOR", "D") == "HELLO"


def test_vigenere_known():
    assert enc_text("vigenere", "ATTACKATDAWN", "LEMON") == "LXFOPVEFRNHR"
    assert dec_text("vigenere", "LXFOPVEFRNHR", "LEMON") == "ATTACKATDAWN"


def test_autokey_known():
    assert enc_text("autokey", "ATTACKATDAWN", "QUEENLY") == "QNXEPVYTWTWP"
    assert dec_text("autokey", "QNXEPVYTWTWP", "QUEENLY") == "ATTACKATDAWN"


def test_playfair_known():
    ct = enc_text("playfair", "HIDETHEGOLDINTHETREESTUMP", "PLAYFAIR EXAMPLE")
    assert ct == "BMODZBXDNABEKUDMUIXMMOUVIF"
    assert dec_text("playfair", ct, "PLAYFAIR EXAMPLE") == "HIDETHEGOLDINTHETREXESTUMP"


def test_hill_known():
    assert enc_text("hill", "ACT", "GYBNQKURP") == "POH"
    assert dec_text("hill", "POH", "GYBNQKURP") == "ACT"


def test_transposition_known():
    ct = enc_text("transposition", "WEAREDISCOVEREDFLEEATONCEQKJEU", "ZEBRAS")
    assert ct == "EVLNEACDTKESEAQROFOJDEECUWIREE"
    assert dec_text("transposition", ct, "ZEBRAS") == "WEAREDISCOVEREDFLEEATONCEQKJEU"


def test_playfair_traditional_preparation():
    # double letters get an X, J becomes I, odd length is padded
    c = get_cipher("playfair")
    key = c.parse_key("MONARCHY", 26)
    pt = c.decrypt(c.encrypt(to_indices("BALLOON", 26), key, 26), key, 26)
    assert from_indices(pt, 26) == "BALXLOON"


# ---------------------------------------------------------------- round trips (file mode, m=64)
@pytest.mark.parametrize("name", FILE_CIPHERS + ("caesar",))
@pytest.mark.parametrize("length", [0, 1, 2, 3, 7, 12, 13, 100, 1001, 5000])
def test_roundtrip_mod64(name, length):
    c = get_cipher(name)
    key = c.key_from_material(b"unit-test-material-" + name.encode(), 64)
    data = rng.integers(0, 64, length).astype(np.uint8)
    ct = c.encrypt(data, key, 64)
    assert ct.dtype == np.uint8 and ct.max(initial=0) < 64
    pt = c.decrypt(ct, key, 64)
    assert len(pt) == len(ct)
    assert np.array_equal(pt[:length], data)


@pytest.mark.parametrize("name", ["vigenere", "hill", "autokey", "transposition", "caesar"])
@pytest.mark.parametrize("length", [0, 1, 5, 26, 77, 1000])
def test_roundtrip_mod26(name, length):
    c = get_cipher(name)
    key = c.key_from_material(b"mod26-material", 26)
    data = rng.integers(0, 26, length).astype(np.uint8)
    ct = c.encrypt(data, key, 26)
    assert np.array_equal(c.decrypt(ct, key, 26)[:length], data)


def test_autokey_decrypt_all_primer_lengths():
    c = get_cipher("autokey")
    for k in range(1, 20):
        primer = rng.integers(0, 64, k)
        for n in (0, 1, k - 1 if k > 1 else 1, k, k + 1, 5 * k + 3, 1000):
            data = rng.integers(0, 64, n).astype(np.uint8)
            assert np.array_equal(c.decrypt(c.encrypt(data, primer, 64), primer, 64), data)


def test_playfair_identical_pairs_reversible_mod64():
    c = get_cipher("playfair")
    key = c.key_from_material(b"pf", 64)
    data = np.array([5, 5, 5, 5, 9, 9, 0, 0, 63, 63], dtype=np.uint8)
    assert np.array_equal(c.decrypt(c.encrypt(data, key, 64), key, 64), data)


def test_encryption_actually_changes_data():
    for name in FILE_CIPHERS:
        c = get_cipher(name)
        key = c.key_from_material(b"change-check", 64)
        data = rng.integers(0, 64, 2000).astype(np.uint8)
        ct = c.encrypt(data, key, 64)
        n = min(len(ct), len(data))
        assert (ct[:n] != data[:n]).mean() > 0.5 or name == "transposition"
        if name == "transposition":
            assert not np.array_equal(ct[:n], data[:n])
            assert sorted(ct.tolist()) == sorted(np.concatenate([data, np.zeros(len(ct) - len(data), np.uint8)]).tolist())


# ---------------------------------------------------------------- keys
@pytest.mark.parametrize("name", FILE_CIPHERS)
@pytest.mark.parametrize("m", [26, 64])
def test_key_from_material_deterministic(name, m):
    c = get_cipher(name)
    k1 = c.key_from_material(b"same", m)
    k2 = c.key_from_material(b"same", m)
    k3 = c.key_from_material(b"different", m)
    assert np.array_equal(np.asarray(k1), np.asarray(k2))
    assert not np.array_equal(np.asarray(k1), np.asarray(k3))


@pytest.mark.parametrize("m", [26, 64])
def test_hill_derived_keys_always_invertible(m):
    c = get_cipher("hill")
    for i in range(200):
        K = c.key_from_material(f"seed{i}".encode(), m)
        Kinv = mat_inv_mod(K, m)
        assert np.array_equal((K @ Kinv) % m, np.eye(3, dtype=np.int64))


def test_playfair_grid_is_permutation():
    c = get_cipher("playfair")
    g64 = c.key_from_material(b"x", 64)
    g26 = c.key_from_material(b"x", 26)
    assert sorted(g64) == list(range(64))
    assert sorted(g26) == [i for i in range(26) if i != 9]


def test_hill_rejects_non_invertible_key():
    with pytest.raises(ValueError, match="not invertible"):
        get_cipher("hill").parse_key("AAAA", 26)


def test_bad_inputs():
    with pytest.raises(ValueError):
        get_cipher("vigenere").parse_key("123", 26)
    with pytest.raises(ValueError):
        get_cipher("transposition").parse_key("A", 26)
    with pytest.raises(ValueError):
        get_cipher("playfair").decrypt(np.array([1, 2, 3]), get_cipher("playfair").parse_key("KEY"), 26)
    with pytest.raises(ValueError):
        get_cipher("caesar").encrypt(np.array([99]), 1, 64)
    with pytest.raises(ValueError):
        get_cipher("nope")


def test_registry_ids_unique():
    ids = [c.id for c in CIPHERS.values()]
    assert len(ids) == len(set(ids))
    for c in CIPHERS.values():
        assert get_cipher_by_id(c.id) is c


# ---------------------------------------------------------------- chained pipeline (what Phase 2 will do)
def test_chain_with_length_tracking():
    import itertools
    data = rng.integers(0, 64, 1003).astype(np.uint8)
    for seq in itertools.permutations(FILE_CIPHERS, 3):
        arr, lengths, keys = data, [], []
        for i, name in enumerate(seq):
            c = get_cipher(name)
            key = c.key_from_material(f"{name}-{i}".encode(), 64)
            keys.append(key)
            lengths.append(len(arr))
            arr = c.encrypt(arr, key, 64)
        for name, key, length in zip(reversed(seq), reversed(keys), reversed(lengths)):
            arr = get_cipher(name).decrypt(arr, key, 64)[:length]
        assert np.array_equal(arr, data), seq


# ---------------------------------------------------------------- traces
TRACE_CASES = [
    ("caesar", "ATTACK AT DAWN", "5"),
    ("vigenere", "Attack at dawn", "LEMON"),
    ("autokey", "ATTACKATDAWN", "QUEENLY"),
    ("playfair", "HIDE THE GOLD", "PLAYFAIR EXAMPLE"),
    ("hill", "ATTACKATDAWN", "GYBNQKURP"),
    ("hill", "HELP", "DDCF"),
    ("transposition", "WEAREDISCOVERED", "ZEBRAS"),
]


@pytest.mark.parametrize("name,text,key", TRACE_CASES)
def test_trace_matches_engine_and_roundtrips(name, text, key):
    c = get_cipher(name)
    t = c.trace(text, key, "encrypt")
    k = c.parse_key(key, 26)
    plain_idx = to_indices("".join(ch for ch in text.upper() if ch.isalpha()), 26)
    engine_out = from_indices(c.encrypt(plain_idx, k, 26), 26)
    assert t["output"] == engine_out
    assert t["steps"] and t["key"]["display"]
    back = c.trace(t["output"], key, "decrypt")
    assert back["output"] == from_indices(c.decrypt(to_indices(t["output"], 26), k, 26), 26)


def test_trace_playfair_details():
    t = get_cipher("playfair").trace("HIDETHEGOLDINTHETREESTUMP", "PLAYFAIR EXAMPLE", "encrypt")
    assert t["meta"]["grid"][0] == "PLAYF"
    assert t["output"] == "BMODZBXDNABEKUDMUIXMMOUVIF"
    assert any("inserted X" in n for n in t["meta"]["notes"])
    assert {s["rule"] for s in t["steps"]} <= {"same row", "same column", "rectangle"}


def test_trace_limits_and_errors():
    with pytest.raises(ValueError):
        get_cipher("vigenere").trace("A" * 201, "KEY")
    with pytest.raises(ValueError):
        get_cipher("vigenere").trace("123", "KEY")
    with pytest.raises(ValueError):
        get_cipher("hill").trace("ABCD", "GYBNQKURP", "decrypt")


# ---------------------------------------------------------------- speed (5 MB file ~ 6.7M Base64 symbols)
@pytest.mark.parametrize("name", FILE_CIPHERS)
def test_performance_5mb(name):
    c = get_cipher(name)
    key = c.key_from_material(b"perf", 64)
    data = rng.integers(0, 64, 6_700_000).astype(np.uint8)
    t0 = time.perf_counter()
    ct = c.encrypt(data, key, 64)
    pt = c.decrypt(ct, key, 64)
    elapsed = time.perf_counter() - t0
    assert np.array_equal(pt[:len(data)], data)
    assert elapsed < 6, f"{name} took {elapsed:.2f}s"
