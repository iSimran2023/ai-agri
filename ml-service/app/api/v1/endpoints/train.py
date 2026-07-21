from fastapi import APIRouter

router = APIRouter()


@router.post("/train")
def train_model():
    return {"success": True, "data": None, "error": None, "message": "Training not yet implemented"}
