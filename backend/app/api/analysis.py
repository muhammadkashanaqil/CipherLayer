from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field

from app.analysis.caesar_attack import caesar_bruteforce
from app.analysis.frequency import analyse_frequency
from app.analysis.hill_attack import hill_known_plaintext
from app.analysis.samples import SAMPLES
from app.analysis.transposition_attack import transposition_bruteforce
from app.analysis.vigenere_attack import vigenere_break
from app.ciphers import get_cipher
from app.ciphers.alphabet import from_indices, normalize_text, to_indices
from app.core.errors import InvalidInputError

from .deps import job_slot
from .tracking import track

router = APIRouter(prefix="/api/analysis", tags=["cryptanalysis lab"])

TEXT = Field(min_length=1, max_length=30000)
GENERATE_CIPHERS = ("caesar", "vigenere", "autokey", "playfair", "hill", "transposition")


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except ValueError as exc:
        raise InvalidInputError(str(exc)) from None


class TextIn(BaseModel):
    text: str = TEXT


class CiphertextIn(BaseModel):
    ciphertext: str = TEXT


class VigenereIn(CiphertextIn):
    max_key_length: int = Field(default=20, ge=1, le=40)
    key_length: int | None = Field(default=None, ge=1, le=40)


class HillIn(BaseModel):
    known_plaintext: str = TEXT
    known_ciphertext: str = TEXT
    block_size: int = Field(default=2, ge=2, le=4)
    target_ciphertext: str | None = Field(default=None, max_length=30000)


class TranspositionIn(CiphertextIn):
    max_key_length: int = Field(default=8, ge=2, le=8)


class GenerateIn(BaseModel):
    cipher: str
    key: str = Field(max_length=100)
    text: str = TEXT


@router.get("/samples")
def samples():
    """Original English passages to practise on."""
    return {"samples": SAMPLES}


@router.post("/generate")
def generate(req: GenerateIn):
    """Encrypt a text with one classical cipher (classic A-Z mode) to produce ciphertext to attack."""
    if req.cipher not in GENERATE_CIPHERS:
        raise InvalidInputError(f"Choose one of: {', '.join(GENERATE_CIPHERS)}.")
    cipher = get_cipher(req.cipher)
    text = normalize_text(req.text)
    if not text:
        raise InvalidInputError("Enter some text containing letters A-Z.")
    key = _run(cipher.parse_key, req.key, 26)
    ct = from_indices(_run(cipher.encrypt, to_indices(text, 26), key, 26), 26)
    note = ""
    if req.cipher == "playfair":
        note = "Playfair replaces J with I and inserts X between double letters before encrypting."
    elif req.cipher in ("hill", "transposition"):
        note = "The text was padded with X to fill the last block."
    return {"cipher": req.cipher, "plaintext": text, "ciphertext": ct, "note": note}


def _lab(request: Request, attack: str, cipher: str | None, length_of, summarize, fn, *args):
    """Run one attack, log the operation, and (on success) log a tiny non-identifying experiment summary."""
    with track(request, "analysis") as ev:
        ev["sequence"] = [cipher] if cipher else None
        result = _run(fn, *args)
    request.app.state.activity.log_experiment(
        attack, cipher=cipher, input_length=length_of(result), result=summarize(result))
    return result


@router.post("/frequency")
def frequency(req: TextIn, request: Request):
    return _lab(request, "frequency", None, lambda r: r["length"], lambda r: {"ic": r["ic"]},
                analyse_frequency, req.text)


@router.post("/caesar")
def caesar(req: CiphertextIn, request: Request):
    return _lab(request, "caesar", "caesar", lambda r: r["length"],
                lambda r: {"best_shift": r["best_shift"], "confidence": r["confidence"]},
                caesar_bruteforce, req.ciphertext)


@router.post("/vigenere")
def vigenere(req: VigenereIn, request: Request):
    return _lab(request, "vigenere", "vigenere", lambda r: r["length"],
                lambda r: {"key_length": r["key_length"], "key_length_source": r["key_length_source"]},
                vigenere_break, req.ciphertext, req.max_key_length, req.key_length)


@router.post("/hill")
def hill(req: HillIn, request: Request):
    return _lab(request, "hill", "hill", lambda r: r["blocks_available"] * r["block_size"],
                lambda r: {"found": r["found"], "block_size": r["block_size"], "method": r.get("method")},
                hill_known_plaintext, req.known_plaintext, req.known_ciphertext, req.block_size,
                req.target_ciphertext)


@router.post("/transposition")
def transposition(req: TranspositionIn, request: Request, _slot: None = Depends(job_slot)):
    return _lab(request, "transposition", "transposition", lambda r: r["length"],
                lambda r: {"key_length": (r["best"] or {}).get("key_length"),
                           "candidates_tried": r["candidates_tried"], "timed_out": r["timed_out"]},
                transposition_bruteforce, req.ciphertext, req.max_key_length)