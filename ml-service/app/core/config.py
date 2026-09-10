from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "AI Agri Market Prediction - ML Service"
    api_v1_prefix: str = "/api/v1"
    model_store_path: str = "saved_models"
    dataset_path: str = "datasets/prices.csv"
    predict_timeout_seconds: float = 10.0
    train_timeout_seconds: float = 180.0  # training 3 models (incl. grid searches) is much slower than a forecast call

    class Config:
        env_file = ".env"


settings = Settings()
