"""Shared helpers for the routes: upload reading, job limiter, download headers."""
from __future__ import annotations

import re
from urllib.parse import quote

from fastapi import Request, UploadFile

from app.core.errors import PayloadTooLargeError, ServerBusyError


def job_slot(request: Request):
    """Dependency: at most N encrypt/decrypt jobs at a time (scrypt uses ~32 MB each)."""
    sem = request.app.state.job_semaphore
    if not sem.acquire(timeout=request.app.state.settings.busy_timeout_seconds):
        raise ServerBusyError("The server is busy. Please try again in a moment.")
    try:
        yield
    finally:
        sem.release()


def read_upload(file: UploadFile, limit: int) -> bytes:
    """Read an upload, refusing anything bigger than `limit` bytes."""
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise PayloadTooLargeError(f"File is too large (max {limit // (1024 * 1024)} MB).")
    return data


def download_headers(filename: str, extra: dict[str, str] | None = None) -> dict[str, str]:
    """Content-Disposition that works for any filename (ASCII fallback + RFC 5987 UTF-8 name)."""
    fallback = re.sub(r"[^A-Za-z0-9._-]", "_", filename) or "file"
    headers = {
        "Content-Disposition": f"attachment; filename=\"{fallback}\"; filename*=UTF-8''{quote(filename, safe='')}",
    }
    if extra:
        headers.update(extra)
    return headers
