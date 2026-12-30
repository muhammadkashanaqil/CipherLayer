import json
import os
import re
from urllib.parse import unquote

import pytest
from fastapi.testclient import TestClient

from app.ciphers import FILE_CIPHERS
from app.config import Settings
from app.core import MAX_FILE_BYTES, kdf
from app.main import create_app

PW = "correct horse battery"
ORIGIN = "http://localhost:5173"


@pytest.fixture(autouse=True)
def fast_kdf(monkeypatch):
    monkeypatch.setattr(kdf, "SCRYPT_N", 2 ** 10)


@pytest.fixture()
def app():
    return create_app(Settings(allowed_origins=f"{ORIGIN}/,https://cipherlayer.vercel.app",
                               max_concurrent_jobs=1, busy_timeout_seconds=0.2))


@pytest.fixture()
def client(app):
    return TestClient(app)


def enc(client, data=b"hello world", name="note.txt", pw=PW, seq=None, mime="text/plain"):
    seq = seq if seq is not None else list(FILE_CIPHERS)
    return client.post("/api/encrypt", files={"file": (name, data, mime)},
                       data={"password": pw, "sequence": json.dumps(seq)})


def dec(client, blob, pw=PW, name="x.clyr"):
    return client.post("/api/decrypt", files={"file": (name, blob, "application/octet-stream")},
                       data={"password": pw})


# ------------------------------------------------------------------ basics
def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_ciphers_listing(client):
    j = client.get("/api/ciphers").json()
    names = {c["name"]: c for c in j["ciphers"]}
    assert set(FILE_CIPHERS) <= set(names) and names["caesar"]["file_mode"] is False
    assert all(names[n]["file_mode"] for n in FILE_CIPHERS)
    assert j["limits"]["max_file_bytes"] == MAX_FILE_BYTES and j["limits"]["min_password_chars"] == 8


def test_docs_and_unknown_route_shape(client):
    assert client.get("/docs").status_code == 200
    r = client.get("/api/nope")
    assert r.status_code == 404 and set(r.json()) == {"detail", "code"}


def test_security_headers(client):
    r = client.get("/api/health")
    assert r.headers["cache-control"] == "no-store"
    assert r.headers["x-content-type-options"] == "nosniff"


# ------------------------------------------------------------------ encrypt / decrypt
def test_encrypt_decrypt_roundtrip_over_http(client):
    data = os.urandom(20000)
    r = enc(client, data, name="photo.png", mime="image/png")
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/octet-stream"
    assert 'filename="photo.png.clyr"' in r.headers["content-disposition"]
    assert r.headers["x-cipherlayer-sequence"] == ",".join(FILE_CIPHERS)
    assert data not in r.content

    r2 = dec(client, r.content)
    assert r2.status_code == 200 and r2.content == data
    assert 'filename="photo.png"' in r2.headers["content-disposition"]
    assert r2.headers["x-cipherlayer-mime"] == "image/png"
    assert r2.headers["content-type"] == "application/octet-stream"      # never rendered inline


def test_unicode_filename(client):
    r = enc(client, b"abc", name="Résumé 简历.pdf", mime="application/pdf")
    cd = r.headers["content-disposition"]
    assert unquote(re.search(r"filename\*=UTF-8''(.+)$", cd).group(1)) == "Résumé 简历.pdf.clyr"
    d = dec(client, r.content)
    assert unquote(re.search(r"filename\*=UTF-8''(.+)$", d.headers["content-disposition"]).group(1)) == "Résumé 简历.pdf"


def test_sequence_formats_and_empty_file(client):
    r = enc(client, b"", seq=["hill"])
    assert dec(client, r.content).content == b""
    r = client.post("/api/encrypt", files={"file": ("a.txt", b"zz", "text/plain")},
                    data={"password": PW, "sequence": "playfair, autokey"})        # comma form
    assert r.status_code == 200 and dec(client, r.content).content == b"zz"


def test_wrong_password_401(client):
    blob = enc(client).content
    r = dec(client, blob, pw="not the password")
    assert r.status_code == 401 and r.json()["code"] == "decryption_failed"


def test_tampered_and_invalid_files(client):
    blob = bytearray(enc(client).content)
    blob[-1] ^= 1
    assert dec(client, bytes(blob)).status_code == 401
    r = dec(client, os.urandom(300))
    assert r.status_code == 400 and r.json()["code"] == "invalid_file"
    assert dec(client, b"short").status_code == 400


def test_validation_errors_422(client):
    assert enc(client, pw="short").status_code == 422
    assert enc(client, seq=[]).status_code == 422
    assert enc(client, seq=["caesar"]).status_code == 422
    assert enc(client, seq=["bogus"]).json()["code"] == "invalid_input"
    bad = client.post("/api/encrypt", files={"file": ("a", b"x")}, data={"password": PW, "sequence": "[not json"})
    assert bad.status_code == 422
    missing = client.post("/api/encrypt", data={"password": PW, "sequence": "hill"})
    assert missing.status_code == 422 and missing.json()["code"] == "validation_error"
    assert "file" in missing.json()["detail"]


def test_file_too_large(client):
    r = enc(client, os.urandom(MAX_FILE_BYTES + 1))
    assert r.status_code == 413 and r.json()["code"] == "file_too_large"
    ok = enc(client, os.urandom(MAX_FILE_BYTES), seq=["vigenere"])
    assert ok.status_code == 200


def test_declared_oversize_request_rejected_early(client):
    r = client.post("/api/encrypt", content=b"x", headers={"content-length": str(50 * 1024 * 1024),
                                                           "content-type": "multipart/form-data; boundary=x"})
    assert r.status_code == 413


def test_inspect(client):
    blob = enc(client, seq=["playfair", "hill"]).content
    r = client.post("/api/inspect", files={"file": ("a.clyr", blob)})
    assert r.status_code == 200 and r.json()["sequence"] == ["playfair", "hill"]
    assert client.post("/api/inspect", files={"file": ("a", b"junk" * 20)}).status_code == 400


def test_busy_server_returns_503(app, client):
    sem = app.state.job_semaphore
    assert sem.acquire(timeout=1)
    try:
        r = enc(client)
        assert r.status_code == 503 and r.json()["code"] == "server_busy"
    finally:
        sem.release()
    assert enc(client).status_code == 200            # recovers after the slot is free


# ------------------------------------------------------------------ visualize
@pytest.mark.parametrize("cipher,key,text", [
    ("caesar", "3", "Hello"), ("vigenere", "LEMON", "ATTACK AT DAWN"), ("autokey", "QUEENLY", "ATTACKATDAWN"),
    ("playfair", "MONARCHY", "Instruments"), ("hill", "GYBNQKURP", "ACT"), ("transposition", "ZEBRAS", "WEAREDISCOVERED"),
])
@pytest.mark.parametrize("mode", ["encrypt", "decrypt"])
def test_visualize_all_ciphers_serialise(client, cipher, key, text, mode):
    if mode == "decrypt" and cipher in ("playfair", "hill", "transposition"):
        text = "ABCDEFGHIJKL"
        if cipher == "playfair":
            text = "ABCDEF"
    r = client.post("/api/visualize", json={"cipher": cipher, "text": text, "key": key, "mode": mode})
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["cipher"] == cipher and j["mode"] == mode and j["steps"] and j["output"]


def test_visualize_errors(client):
    post = lambda **kw: client.post("/api/visualize", json=kw)
    assert post(cipher="nope", text="A", key="k").status_code == 422
    assert post(cipher="hill", text="ABC", key="AAAA").status_code == 422          # not invertible
    assert post(cipher="vigenere", text="123", key="K").status_code == 422          # no letters
    assert post(cipher="vigenere", text="A" * 201, key="K").status_code == 422      # trace limit
    assert post(cipher="vigenere", text="", key="K").status_code == 422             # pydantic
    assert post(cipher="vigenere", text="A", key="K", mode="x").status_code == 422


# ------------------------------------------------------------------ CORS
def test_cors_allowed_origin(client):
    pre = client.options("/api/encrypt", headers={"Origin": ORIGIN, "Access-Control-Request-Method": "POST"})
    assert pre.status_code == 200 and pre.headers["access-control-allow-origin"] == ORIGIN
    r = enc(client)
    r2 = client.post("/api/encrypt", files={"file": ("a", b"x")}, data={"password": PW, "sequence": "hill"},
                     headers={"Origin": "https://cipherlayer.vercel.app"})
    assert r2.headers["access-control-allow-origin"] == "https://cipherlayer.vercel.app"
    assert "content-disposition" in r2.headers["access-control-expose-headers"].lower()


def test_cors_blocked_origin(client):
    pre = client.options("/api/encrypt", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"})
    assert "access-control-allow-origin" not in pre.headers
    r = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in r.headers
