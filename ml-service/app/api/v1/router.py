from fastapi import APIRouter

from app.api.v1.endpoints import health, predict, train

api_router = APIRouter()

api_router.include_router(health.router, tags=["health"])
api_router.include_router(predict.router, tags=["predictions"])
api_router.include_router(train.router, tags=["training"])
