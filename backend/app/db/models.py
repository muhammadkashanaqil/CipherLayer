"""Two small tables. Nothing here can identify a person or reconstruct a file:
no filenames, no file contents, no passwords, no keys, no IP addresses."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Index, Integer, String, Uuid, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

JSONType = JSON().with_variant(JSONB(), "postgresql")


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class OperationLog(Base):
    __tablename__ = "operation_log"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, server_default=func.now())
    operation: Mapped[str] = mapped_column(String(20))               # encrypt | decrypt | visualize | analysis
    cipher_sequence: Mapped[list | None] = mapped_column(JSONType, nullable=True)
    file_size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    success: Mapped[bool] = mapped_column(Boolean)
    error_code: Mapped[str | None] = mapped_column(String(40), nullable=True)

    __table_args__ = (Index("ix_operation_log_created_at", "created_at"),)


class LabExperiment(Base):
    __tablename__ = "lab_experiments"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, server_default=func.now())
    attack: Mapped[str] = mapped_column(String(30))
    cipher: Mapped[str | None] = mapped_column(String(30), nullable=True)
    input_length: Mapped[int | None] = mapped_column(Integer, nullable=True)
    result: Mapped[dict | None] = mapped_column(JSONType, nullable=True)   # small summary only

    __table_args__ = (Index("ix_lab_experiments_created_at", "created_at"),)