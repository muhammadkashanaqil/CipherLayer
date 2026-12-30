from __future__ import annotations

import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api import activity as activity_routes
from app.api import analysis, ciphers, files, health
from app.config import Settings, get_settings
from app.core.errors import CipherLayerError
from app.core.pipeline import MAX_CONTAINER_BYTES
from app.db.activity import Activity

log = logging.getLogger("cipherlayer")

# Anything larger than this is refused before the body is even parsed.
MAX_REQUEST_BYTES = MAX_CONTAINER_BYTES + 64 * 1024
UPLOAD_PATHS = ("/api/encrypt", "/api/decrypt", "/api/inspect")


def _error(status: int, detail: str, code: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"detail": detail, "code": code})


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    activity = Activity(settings.database_url, auto_create=settings.db_auto_create,
                        retention_days=settings.db_retention_days, schema=settings.db_schema)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        activity.start()          # no-op when no database is configured
        yield
        activity.stop()

    app = FastAPI(title="CipherLayer API", version="1.0.0", lifespan=lifespan,
                  description="Two-layer file encryption (classical ciphers + AES-256-GCM) and cryptography learning tools.")
    app.state.settings = settings
    app.state.activity = activity
    app.state.job_semaphore = threading.BoundedSemaphore(settings.max_concurrent_jobs)

    # ---- middleware (added first = inner; CORS is added last = outermost) -------------
    @app.middleware("http")
    async def guard_and_harden(request: Request, call_next):
        if request.method == "POST" and request.url.path in UPLOAD_PATHS:
            try:
                declared = int(request.headers.get("content-length", "0"))
            except ValueError:
                return _error(400, "Invalid Content-Length header.", "bad_request")
            if declared > MAX_REQUEST_BYTES:
                return _error(413, "Upload is too large.", "file_too_large")
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
        expose_headers=["Content-Disposition", "X-CipherLayer-Mime", "X-CipherLayer-Sequence"],
        max_age=600,
    )

    # ---- error handlers: every error has the same JSON shape {detail, code} ------------
    @app.exception_handler(CipherLayerError)
    async def handle_app_error(_: Request, exc: CipherLayerError):
        return _error(exc.status_code, str(exc), exc.code)

    @app.exception_handler(RequestValidationError)
    async def handle_validation(_: Request, exc: RequestValidationError):
        parts = []
        for err in exc.errors():
            loc = ".".join(str(p) for p in err["loc"] if p not in ("body", "query"))
            parts.append(f"{loc}: {err['msg']}" if loc else err["msg"])
        return _error(422, "; ".join(parts) or "Invalid request.", "validation_error")

    @app.exception_handler(StarletteHTTPException)
    async def handle_http(_: Request, exc: StarletteHTTPException):
        return _error(exc.status_code, str(exc.detail), "http_error")

    @app.exception_handler(Exception)
    async def handle_unexpected(request: Request, exc: Exception):
        # Log the type and route only: never request bodies, files or passwords.
        log.error("Unhandled %s on %s %s", type(exc).__name__, request.method, request.url.path)
        return _error(500, "Internal server error.", "internal_error")

    for router in (health.router, activity_routes.router, ciphers.router, files.router, analysis.router):
        app.include_router(router)
    return app


app = create_app()