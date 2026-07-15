import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

class Settings(BaseSettings):
    # API settings
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    
    # Gemini configurations
    GEMINI_API_KEY: str = Field(..., env="GEMINI_API_KEY")
    
    # JWT security configs
    JWT_SECRET: str = "your_default_jwt_secret_key_here"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    
    # Database
    DATABASE_URL: str = "sqlite:///./travel_reimbursement.db"
    
    # Default Policy Rules
    MEAL_DAILY_LIMIT: float = 75.0
    LODGING_NIGHTLY_LIMIT: float = 200.0
    GROUND_TRANSPORT_DAILY_LIMIT: float = 50.0
    RECEIPT_THRESHOLD: float = 25.0
    SUBMISSION_WINDOW_DAYS: int = 30
    
    # Approval tiers
    AUTO_APPROVE_LIMIT: float = 500.0
    MANAGER_APPROVE_LIMIT: float = 2000.0

    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
