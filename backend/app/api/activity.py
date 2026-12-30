from __future__ import annotations

from fastapi import APIRouter, Query, Request

router = APIRouter(prefix="/api", tags=["activity"])


@router.get("/activity/summary")
def activity_summary(request: Request):
    """Aggregate usage statistics (no files, names, passwords or keys are ever stored)."""
    act = request.app.state.activity
    return act.summary() if act.enabled else {"enabled": False}


@router.get("/activity/recent")
def activity_recent(request: Request, limit: int = Query(20, ge=1, le=50)):
    act = request.app.state.activity
    return act.recent(limit) if act.enabled else {"enabled": False, "operations": [], "experiments": []}


@router.get("/health/db")
def health_db(request: Request):
    """Used after deployment to verify the database connection."""
    act = request.app.state.activity
    return {"enabled": act.enabled, "connected": act.ping()}