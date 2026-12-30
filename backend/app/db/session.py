from __future__ import annotations

from urllib.parse import urlsplit

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.pool import StaticPool


def normalize_url(url: str) -> str:
    """Accept the URLs Supabase/Render hand out (postgres:// or postgresql://) and use the psycopg 3 driver."""
    url = url.strip()
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


def make_engine(url: str, schema: str | None = None) -> Engine:
    url = normalize_url(url)
    if url.startswith("sqlite"):
        # SQLite is only for local development and tests.
        kwargs: dict = {"connect_args": {"check_same_thread": False}}
        if url in ("sqlite://", "sqlite:///:memory:"):
            kwargs["poolclass"] = StaticPool
        return create_engine(url, **kwargs)

    host = (urlsplit(url).hostname or "").lower()
    connect_args: dict = {
        "connect_timeout": 8,
        # Supabase's pooler (pgbouncer, transaction mode) does not support prepared statements.
        "prepare_threshold": None,
    }
    if host and host not in ("localhost", "127.0.0.1", "::1"):
        connect_args["sslmode"] = "require"          # Supabase requires TLS
    engine = create_engine(url, connect_args=connect_args, pool_size=3, max_overflow=2,
                           pool_pre_ping=True, pool_recycle=300)
    if schema:
        # every table of our models lives in this schema instead of the default "public"
        engine = engine.execution_options(schema_translate_map={None: schema})
    return engine