"""Fire-and-forget activity logging + read-only statistics.

Design goals (this is a *side feature*; it must never hurt the main app):
* Logging never blocks a request: events go into a queue and a background thread writes them.
* If the database is down, slow or misconfigured, requests still succeed. After 3 consecutive
  failures the writer pauses for 60 s instead of hammering the database.
* Only coarse, non-identifying data is ever stored (see models.py).
"""
from __future__ import annotations

import logging
import queue
import re
import threading
import time
from collections import Counter
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.ciphers import CIPHERS
from app.core.errors import DatabaseUnavailableError

from .models import Base, LabExperiment, OperationLog
from .session import make_engine

log = logging.getLogger("cipherlayer.db")

_STOP = object()
_PAUSE_SECONDS = 60
_MAX_FAILURES = 3
_ALLOWED_OPERATIONS = {"encrypt", "decrypt", "visualize", "analysis"}
_SCHEMA_RE = re.compile(r"^[a-z_][a-z0-9_]{0,40}$")


def _clean_sequence(seq) -> list[str] | None:
    """Only known cipher names are ever stored (user input never reaches the database as free text)."""
    if not isinstance(seq, (list, tuple)):
        return None
    out = [s for s in seq if isinstance(s, str) and s in CIPHERS][:10]
    return out or None


def _utc(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


class Activity:
    def __init__(self, url: str | None, *, auto_create: bool = True, retention_days: int = 90,
                 queue_size: int = 1000, schema: str | None = "cipherlayer"):
        if schema is not None and not _SCHEMA_RE.match(schema):
            raise ValueError("DB_SCHEMA must be lowercase letters, digits and underscores (max 41 characters).")
        self.enabled = bool(url)
        self.schema = schema if (url and not url.strip().startswith("sqlite")) else None   # SQLite has no schemas
        self.engine = make_engine(url, self.schema) if url else None
        self.auto_create = auto_create
        self.retention_days = retention_days
        self._q: queue.Queue = queue.Queue(maxsize=queue_size)
        self._thread: threading.Thread | None = None
        self._lock = threading.Lock()
        self._schema_ready = False
        self._failures = 0
        self._paused_until = 0.0
        self.written = self.failed = self.dropped = 0

    # ------------------------------------------------------------------ schema
    def ensure_schema(self) -> bool:
        """Create tables if missing. On Postgres also enable row-level security so that
        Supabase's public API key can never read these tables (our backend connects as the
        database owner, which bypasses RLS)."""
        if not self.enabled:
            return False
        try:
            if self.auto_create:
                if self.schema:
                    with self.engine.begin() as conn:
                        conn.execute(text(f'CREATE SCHEMA IF NOT EXISTS "{self.schema}"'))
                Base.metadata.create_all(self.engine)           # only creates our two tables, never alters others
                if self.engine.dialect.name == "postgresql":
                    prefix = f'"{self.schema}".' if self.schema else ""
                    with self.engine.begin() as conn:
                        for table in ("operation_log", "lab_experiments"):
                            conn.execute(text(f"ALTER TABLE {prefix}{table} ENABLE ROW LEVEL SECURITY"))
            self._schema_ready = True
        except Exception as exc:                                  # noqa: BLE001
            log.warning("Database schema setup failed: %s", type(exc).__name__)
            self._schema_ready = False
        return self._schema_ready

    def prune(self) -> int:
        if not self.enabled or self.retention_days <= 0:
            return 0
        cutoff = datetime.now(timezone.utc) - timedelta(days=self.retention_days)
        try:
            with Session(self.engine) as s:
                n = 0
                for model in (OperationLog, LabExperiment):
                    n += s.execute(delete(model).where(model.created_at < cutoff)).rowcount or 0
                s.commit()
            return n
        except Exception as exc:                                  # noqa: BLE001
            log.warning("Database prune failed: %s", type(exc).__name__)
            return 0

    # ------------------------------------------------------------------ writing
    def start(self) -> None:
        if not self.enabled:
            return
        with self._lock:
            if self._thread is None:
                self._thread = threading.Thread(target=self._worker, name="activity-writer", daemon=True)
                self._thread.start()

    def _enqueue(self, item) -> None:
        if not self.enabled:
            return
        self.start()
        try:
            self._q.put_nowait(item)
        except queue.Full:
            self.dropped += 1

    def log_operation(self, operation: str, *, sequence=None, size: int | None = None,
                      duration_ms: int | None = None, success: bool = True, error_code: str | None = None) -> None:
        if operation not in _ALLOWED_OPERATIONS:
            return
        self._enqueue(("op", dict(
            operation=operation, cipher_sequence=_clean_sequence(sequence),
            file_size_bytes=size if isinstance(size, int) and size >= 0 else None,
            duration_ms=duration_ms if isinstance(duration_ms, int) else None,
            success=bool(success), error_code=(error_code or None) and str(error_code)[:40])))

    def log_experiment(self, attack: str, *, cipher: str | None = None, input_length: int | None = None,
                       result: dict | None = None) -> None:
        self._enqueue(("exp", dict(
            attack=str(attack)[:30], cipher=cipher if cipher in CIPHERS else None,
            input_length=input_length if isinstance(input_length, int) else None, result=result)))

    def _worker(self) -> None:
        self.ensure_schema()
        if self._schema_ready:
            self.prune()
        while True:
            item = self._q.get()
            try:
                if item is _STOP:
                    return
                self._write(item)
            finally:
                self._q.task_done()

    def _write(self, item) -> None:
        now = time.monotonic()
        if now < self._paused_until:
            self.dropped += 1
            return
        try:
            if not self._schema_ready and not self.ensure_schema():
                raise RuntimeError("schema not ready")
            kind, data = item
            with Session(self.engine) as s:
                s.add((OperationLog if kind == "op" else LabExperiment)(**data))
                s.commit()
            self.written += 1
            self._failures = 0
        except Exception as exc:                                  # noqa: BLE001  (never let the writer die)
            self.failed += 1
            self._failures += 1
            log.warning("Activity write failed (%s)", type(exc).__name__)
            if self._failures >= _MAX_FAILURES:
                self._paused_until = time.monotonic() + _PAUSE_SECONDS
                self._failures = 0

    def flush(self, timeout: float = 5.0) -> bool:
        """Wait until queued events are written (used by tests and graceful shutdown)."""
        end = time.monotonic() + timeout
        while self._q.unfinished_tasks and time.monotonic() < end:
            time.sleep(0.01)
        return self._q.unfinished_tasks == 0

    def stop(self) -> None:
        if self._thread is not None:
            self.flush(3)
            self._q.put(_STOP)
            self._thread.join(timeout=3)
            self._thread = None
        if self.engine is not None:
            self.engine.dispose()

    # ------------------------------------------------------------------ reading
    def _session(self) -> Session:
        if not self.enabled:
            raise DatabaseUnavailableError("The activity database is not configured.")
        return Session(self.engine)

    def ping(self) -> bool:
        if not self.enabled:
            return False
        try:
            with self.engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return True
        except Exception:                                          # noqa: BLE001
            return False

    def summary(self) -> dict:
        try:
            with self._session() as s:
                total = s.scalar(select(func.count()).select_from(OperationLog)) or 0
                ok = s.scalar(select(func.count()).select_from(OperationLog).where(OperationLog.success.is_(True))) or 0
                by_op = dict(s.execute(select(OperationLog.operation, func.count())
                                       .group_by(OperationLog.operation)).all())
                avg = {op: int(round(float(v))) for op, v in s.execute(
                    select(OperationLog.operation, func.avg(OperationLog.duration_ms))
                    .where(OperationLog.duration_ms.is_not(None)).group_by(OperationLog.operation)).all()}
                errors = dict(s.execute(select(OperationLog.error_code, func.count())
                                        .where(OperationLog.success.is_(False), OperationLog.error_code.is_not(None))
                                        .group_by(OperationLog.error_code)).all())
                since = datetime.now(timezone.utc) - timedelta(hours=24)
                last_24h = s.scalar(select(func.count()).select_from(OperationLog)
                                    .where(OperationLog.created_at >= since)) or 0
                seqs = s.scalars(select(OperationLog.cipher_sequence)
                                 .where(OperationLog.operation.in_(("encrypt", "decrypt")),
                                        OperationLog.success.is_(True),
                                        OperationLog.cipher_sequence.is_not(None))
                                 .order_by(OperationLog.created_at.desc()).limit(2000)).all()
                attacks = dict(s.execute(select(LabExperiment.attack, func.count())
                                         .group_by(LabExperiment.attack)).all())
            usage = Counter(name for seq in seqs for name in (seq or []))
            return {
                "enabled": True,
                "total_operations": total,
                "success_rate": round(ok / total, 4) if total else None,
                "last_24h": last_24h,
                "by_operation": by_op,
                "avg_duration_ms": avg,
                "errors_by_code": errors,
                "cipher_usage": dict(usage.most_common()),
                "cipher_usage_note": "Successful encrypt/decrypt operations, latest 2000.",
                "lab_experiments_by_attack": attacks,
            }
        except SQLAlchemyError:
            raise DatabaseUnavailableError("The activity database is currently unavailable.") from None

    def recent(self, limit: int = 20) -> dict:
        limit = max(1, min(int(limit), 50))
        try:
            with self._session() as s:
                ops = s.scalars(select(OperationLog).order_by(OperationLog.created_at.desc()).limit(limit)).all()
                exps = s.scalars(select(LabExperiment).order_by(LabExperiment.created_at.desc()).limit(limit)).all()
                return {
                    "enabled": True,
                    "operations": [{"time": _utc(o.created_at), "operation": o.operation,
                                    "cipher_sequence": o.cipher_sequence, "file_size_bytes": o.file_size_bytes,
                                    "duration_ms": o.duration_ms, "success": o.success, "error_code": o.error_code}
                                   for o in ops],
                    "experiments": [{"time": _utc(e.created_at), "attack": e.attack, "cipher": e.cipher,
                                     "input_length": e.input_length, "result": e.result} for e in exps],
                }
        except SQLAlchemyError:
            raise DatabaseUnavailableError("The activity database is currently unavailable.") from None