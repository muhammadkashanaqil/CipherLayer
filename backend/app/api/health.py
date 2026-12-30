from fastapi import APIRouter

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health():
    """Used by the frontend to wake the free-tier server and by uptime monitors."""
    return {"status": "ok", "service": "cipherlayer", "version": "1.0.0"}
