from fastapi import APIRouter
router = APIRouter(prefix="/health", tags=["health"])

@router.get("")
def health():
    return {"status":"ok","platform":"NexusOS","version":"11.2-alpha","managed_by":"Electron Launcher"}
