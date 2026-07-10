import os
from datetime import datetime, timezone

from fastapi import APIRouter

router = APIRouter(prefix="/health", tags=["health"])
STARTED_AT = datetime.now(timezone.utc).isoformat()
INSTANCE_ID = os.getenv("NEXUS_INSTANCE_ID", "manual")


@router.get("")
def health() -> dict[str, object]:
    return {
        "status": "ok",
        "ready": True,
        "platform": "NexusOS",
        "version": "11.3-alpha",
        "pid": os.getpid(),
        "instance_id": INSTANCE_ID,
        "started_at": STARTED_AT,
        "managed_by": "Electron Launcher" if INSTANCE_ID != "manual" else "manual",
    }
