from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from app.ciphers import CIPHERS, FILE_CIPHERS, MAX_TRACE_CHARS, get_cipher
from app.core.errors import InvalidInputError
from app.core.pipeline import MAX_FILE_BYTES, MAX_PASSWORD_CHARS, MIN_PASSWORD_CHARS
from app.core.container import MAX_SEQUENCE

from .tracking import track

router = APIRouter(prefix="/api", tags=["ciphers"])


@router.get("/ciphers")
def list_ciphers():
    return {
        "ciphers": [{**c.info(), "file_mode": c.name in FILE_CIPHERS} for c in CIPHERS.values()],
        "limits": {
            "max_file_bytes": MAX_FILE_BYTES,
            "min_password_chars": MIN_PASSWORD_CHARS,
            "max_password_chars": MAX_PASSWORD_CHARS,
            "max_sequence": MAX_SEQUENCE,
            "max_trace_chars": MAX_TRACE_CHARS,
        },
    }


class VisualizeRequest(BaseModel):
    cipher: str
    text: str = Field(min_length=1, max_length=2000)
    key: str = Field(default="", max_length=100)
    mode: Literal["encrypt", "decrypt"] = "encrypt"


@router.post("/visualize")
def visualize(req: VisualizeRequest, request: Request):
    """Step-by-step trace of one classical cipher on a short text (classic A-Z mode)."""
    with track(request, "visualize") as ev:
        ev["sequence"] = [req.cipher]
        try:
            return get_cipher(req.cipher).trace(req.text, req.key, req.mode)
        except ValueError as exc:
            raise InvalidInputError(str(exc)) from None