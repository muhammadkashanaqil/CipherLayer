import random

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.analysis.caesar_attack import caesar_bruteforce
from app.analysis.frequency import analyse_frequency
from app.analysis.hill_attack import hill_known_plaintext
from app.analysis.samples import SAMPLES
from app.analysis.transposition_attack import transposition_bruteforce
from app.analysis.vigenere_attack import vigenere_break
from app.ciphers import get_cipher
from app.ciphers.alphabet import from_indices, normalize_text, to_indices
from app.main import create_app

TEXTS = [normalize_text(s["text"]) for s in SAMPLES]
LONG = "".join(TEXTS)
ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"


def enc(name, text, key):
    c = get_cipher(name)
    return from_indices(c.encrypt(to_indices(normalize_text(text), 26), c.parse_key(key, 26), 26), 26)


def rand_key(rnd, n):
    return "".join(rnd.choice(ALPHA) for _ in range(n))


# ------------------------------------------------------------------ frequency
def test_frequency_of_english_vs_vigenere():
    eng = analyse_frequency(SAMPLES[0]["text"])
    assert eng["ic"] > 0.06 and eng["chi2_vs_english"] < 80
    assert sum(eng["counts"]) == eng["length"] and len(eng["frequencies"]) == 26
    assert "English" in eng["suggestion"]
    vig = analyse_frequency(enc("vigenere", SAMPLES[0]["text"], "LEMON"))
    assert vig["ic"] < 0.05 and vig["chi2_vs_english"] > 3 * eng["chi2_vs_english"]
    assert "polyalphabetic" in vig["suggestion"]
    assert eng["top_bigrams"][0]["count"] >= eng["top_bigrams"][-1]["count"]


def test_frequency_validation():
    with pytest.raises(ValueError):
        analyse_frequency("1234 !!!")


# ------------------------------------------------------------------ caesar
@pytest.mark.parametrize("text", TEXTS)
@pytest.mark.parametrize("shift", range(26))
def test_caesar_bruteforce_recovers_every_shift(text, shift):
    r = caesar_bruteforce(enc("caesar", text, str(shift)))
    assert r["best_shift"] == shift and r["plaintext"] == text
    assert len(r["candidates"]) == 26 and r["confidence"] == "high"


def test_caesar_needs_enough_text():
    with pytest.raises(ValueError):
        caesar_bruteforce("ABC")


# ------------------------------------------------------------------ vigenere
def test_vigenere_break_long_text_many_keys():
    rnd = random.Random(2024)
    for length in range(3, 13):
        for _ in range(3):
            key = rand_key(rnd, length)
            r = vigenere_break(enc("vigenere", LONG, key))
            assert r["key"] == key and r["plaintext"] == LONG, (key, r["key"])


def test_vigenere_break_single_passage_mostly_correct():
    rnd = random.Random(99)
    ok = total = 0
    for text in TEXTS:
        for length in range(3, 9):
            for _ in range(3):
                key = rand_key(rnd, length)
                total += 1
                ok += vigenere_break(enc("vigenere", text, key))["key"] == key
    assert ok / total >= 0.95, f"{ok}/{total}"


def test_vigenere_details():
    r = vigenere_break(enc("vigenere", LONG, "LEMON"))
    assert r["key_length"] == 5 and r["key_length_source"] == "auto"
    ic = {row["key_length"]: row["avg_ic"] for row in r["ic_table"]}
    assert ic[5] > 0.06 and ic[1] < 0.05 and ic[7] < 0.05
    assert 5 in [f["factor"] for f in r["kasiski"]["likely_factors"][:3]]
    assert len(r["columns"]) == 5 and len(r["columns"][0]["chi2_scores"]) == 26
    assert r["columns"][0]["key_letter"] == "L"
    assert r["warnings"] == []


def test_vigenere_user_key_length_and_errors():
    ct = enc("vigenere", LONG, "LEMON")
    assert vigenere_break(ct, key_length=5)["key"] == "LEMON"
    assert vigenere_break(ct, key_length=10)["key"] == "LEMONLEMON"     # multiple of the true length
    assert vigenere_break(ct, key_length=3)["plaintext"] != LONG        # wrong length stays garbled
    with pytest.raises(ValueError):
        vigenere_break(ct, key_length=0)
    with pytest.raises(ValueError):
        vigenere_break("ABC")
    short = vigenere_break(enc("vigenere", TEXTS[0][:60], "KEY"))
    assert short["warnings"]


# ------------------------------------------------------------------ hill
def rand_hill_key(rnd, n):
    c = get_cipher("hill")
    while True:
        raw = rand_key(rnd, n * n)
        try:
            c.parse_key(raw, 26)
            return raw
        except ValueError:
            continue


@pytest.mark.parametrize("n", [2, 3, 4])
def test_hill_known_plaintext_recovers_key(n):
    rnd = random.Random(n)
    for _ in range(10):
        key = rand_hill_key(rnd, n)
        known = TEXTS[0][: 6 * n * n]                       # a realistic amount of known text
        ct = enc("hill", known, key)
        r = hill_known_plaintext(known, ct[: len(known)], n)
        assert r["found"] and r["key_letters"] == key
        # decrypt unseen ciphertext with the recovered key
        secret = TEXTS[1][:60 - 60 % n]
        r2 = hill_known_plaintext(known, ct[: len(known)], n, target_ciphertext=enc("hill", secret, key))
        assert r2["target_plaintext"] == secret


def test_hill_minimum_known_text_and_working():
    key = "GYBNQKURP"
    known = "HELLOWORL"                                   # exactly n*n = 9 letters
    ct = enc("hill", known, key)
    r = hill_known_plaintext(known, ct, 3)
    assert r["found"] and r["key_letters"] == key and r["method"] == "inverse"
    assert r["working"]["formula"].startswith("K = C")
    assert np.array_equal((np.array(r["key_matrix"]) @ np.array(r["inverse_key_matrix"])) % 26, np.eye(3))


def test_hill_crt_fallback_when_no_block_set_is_invertible():
    # None of these plaintext blocks can be inverted mod 26, but mod 2 and mod 13 each have enough information
    known = "YELZAAIR"
    r = hill_known_plaintext(known, enc("hill", known, "DDCF"), 2)
    assert r["found"] and r["method"] == "crt" and r["key_letters"] == "DDCF"
    assert "Chinese" not in r["working"]["formula"] and "mod 2 and mod 13" in r["working"]["formula"]


def test_hill_too_little_known_text_fails_gracefully():
    known = "SECRETWR"                                # first letter of every block is even: mod 2 is underdetermined
    r = hill_known_plaintext(known, enc("hill", known, "DDCF"), 2)
    assert r["found"] is False and "too short" in r["message"]


def test_hill_failures():
    r = hill_known_plaintext(TEXTS[0][:40], "Q" * 40, 2)                 # not a Hill ciphertext
    assert r["found"] is False and "message" in r
    wrong_n = hill_known_plaintext(TEXTS[0][:30], enc("hill", TEXTS[0][:30], "GYBNQKURP"), 2)
    assert wrong_n["found"] is False
    with pytest.raises(ValueError):
        hill_known_plaintext("ABC", "ABC", 3)                           # too short
    with pytest.raises(ValueError):
        hill_known_plaintext("ABCDEFGHIJ", "ABCDEFGHI", 3)              # length mismatch
    with pytest.raises(ValueError):
        hill_known_plaintext("ABCD", "ABCD", 5)


# ------------------------------------------------------------------ transposition
@pytest.mark.parametrize("keyword", ["KEYS", "ZEBRA", "CIPHER", "LEMONS", "SECURITY", "ORANGE", "TZ"])
@pytest.mark.parametrize("which", [0, 1, 2])
def test_transposition_bruteforce(keyword, which):
    text = TEXTS[which][:200]
    ct = enc("transposition", text, keyword)
    r = transposition_bruteforce(ct)
    assert r["best"]["plaintext"][: len(text)] == text
    assert r["best"]["key_length"] == len(keyword)
    order = get_cipher("transposition").parse_key(keyword, 26).tolist()
    assert r["best"]["column_order"] == order


def test_transposition_errors_and_limits():
    with pytest.raises(ValueError, match="multiple of any key length"):
        transposition_bruteforce("ABCDEFGHIJKLMNOPQRSTUVW")             # 23 letters (prime): no rectangle possible
    with pytest.raises(ValueError):
        transposition_bruteforce("A" * 1001)
    with pytest.raises(ValueError):
        transposition_bruteforce("ABC")


def test_transposition_time_limit_respected():
    ct = enc("transposition", TEXTS[0][:240], "SECURITY")
    r = transposition_bruteforce(ct, time_limit=0.0)
    assert r["timed_out"] is True


# ------------------------------------------------------------------ API
@pytest.fixture(scope="module")
def client():
    return TestClient(create_app())


def test_api_samples_and_generate(client):
    s = client.get("/api/analysis/samples").json()["samples"]
    assert len(s) == 3 and all(x["text"] for x in s)
    for cipher, key in [("caesar", "5"), ("vigenere", "LEMON"), ("autokey", "QUEEN"), ("playfair", "MONARCHY"),
                        ("hill", "GYBNQKURP"), ("transposition", "ZEBRA")]:
        r = client.post("/api/analysis/generate", json={"cipher": cipher, "key": key, "text": s[0]["text"]})
        assert r.status_code == 200, r.text
        assert r.json()["ciphertext"] and r.json()["ciphertext"] != r.json()["plaintext"]
    bad = client.post("/api/analysis/generate", json={"cipher": "aes", "key": "k", "text": "hello"})
    assert bad.status_code == 422
    assert client.post("/api/analysis/generate", json={"cipher": "hill", "key": "AAAA", "text": "hello"}).status_code == 422
    assert client.post("/api/analysis/generate", json={"cipher": "caesar", "key": "3", "text": "123"}).status_code == 422


def test_api_full_attack_flows(client):
    text = SAMPLES[0]["text"]
    gen = lambda c, k: client.post("/api/analysis/generate", json={"cipher": c, "key": k, "text": text}).json()["ciphertext"]

    f = client.post("/api/analysis/frequency", json={"text": gen("vigenere", "LEMON")})
    assert f.status_code == 200 and f.json()["ic"] < 0.05

    r = client.post("/api/analysis/caesar", json={"ciphertext": gen("caesar", "11")})
    assert r.json()["best_shift"] == 11

    r = client.post("/api/analysis/vigenere", json={"ciphertext": gen("vigenere", "ZEBRAS" * 1)})
    assert r.status_code == 200 and r.json()["key"] == "ZEBRAS"
    r = client.post("/api/analysis/vigenere", json={"ciphertext": gen("vigenere", "ZEBRAS"), "key_length": 6})
    assert r.json()["key_length_source"] == "user"

    known = normalize_text(text)[:18]
    ct = gen("hill", "GYBNQKURP")
    r = client.post("/api/analysis/hill", json={"known_plaintext": known, "known_ciphertext": ct[:18],
                                                "block_size": 3, "target_ciphertext": ct})
    j = r.json()
    assert j["found"] and j["key_letters"] == "GYBNQKURP" and j["target_plaintext"].startswith(normalize_text(text)[:100])

    r = client.post("/api/analysis/transposition", json={"ciphertext": gen("transposition", "ZEBRAS")[:600]})
    assert r.status_code == 200
    ct6 = gen("transposition", "ZEBRAS")
    r = client.post("/api/analysis/transposition", json={"ciphertext": ct6[:len(ct6) - len(ct6) % 6]})
    assert r.json()["best"]["plaintext"].startswith(normalize_text(text)[:200])


def test_api_errors(client):
    p = client.post
    assert p("/api/analysis/frequency", json={"text": "12345"}).status_code == 422
    assert p("/api/analysis/frequency", json={}).json()["code"] == "validation_error"
    assert p("/api/analysis/vigenere", json={"ciphertext": "ABC"}).status_code == 422
    assert p("/api/analysis/vigenere", json={"ciphertext": "A" * 50, "max_key_length": 99}).status_code == 422
    assert p("/api/analysis/hill", json={"known_plaintext": "ABCD", "known_ciphertext": "ABCD", "block_size": 9}).status_code == 422
    assert p("/api/analysis/transposition", json={"ciphertext": "A" * 2000}).status_code == 422
    assert p("/api/analysis/caesar", json={"ciphertext": "x" * 30001}).status_code == 422
