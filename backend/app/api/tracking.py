"""Context manager that records one operation (success or failure) without ever affecting it."""
from __future__ import annotations

import time
from contextlib import contextmanager

from fastapi import Request

from app.core.errors import CipherLayerError


@contextmanager
def track(request: Request, operation: str):
    activity = request.app.state.activity
    ev: dict = {"sequence": None, "size": None}
    start = time.perf_counter()

    def record(success: bool, code: str | None):
        activity.log_operation(operation, sequence=ev["sequence"], size=ev["size"],
                               duration_ms=int((time.perf_counter() - start) * 1000),
                               success=success, error_code=code)

    try:
        yield ev
    except CipherLayerError as exc:
        record(False, exc.code)
        raise
    except Exception:
        record(False, "internal_error")
        raise
    else:
        record(True, None)