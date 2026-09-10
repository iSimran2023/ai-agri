from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "AI Agri Market Prediction - ML Service"
    api_v1_prefix: str = "/api/v1"
    model_store_path: str = "saved_models"

    class Config:
        env_file = ".env"


settings = Settings()
