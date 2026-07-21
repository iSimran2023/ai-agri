from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
def health_check():
    return {"success": True, "data": {"status": "ok"}, "error": None, "message": "ML service is healthy"}
