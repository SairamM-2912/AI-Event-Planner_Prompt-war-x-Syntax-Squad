from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env", ".env/.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Agent Trio"
    APP_ENV: str = "development"
    DEBUG: bool = False
    SECRET_KEY: str = "dev-only-change-in-production-secret-key"
    JWT_SECRET_KEY: str = "dev-only-change-in-production-jwt-key"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    DATABASE_URL: str = "postgresql+psycopg://postgres:postgres@localhost:5432/agent_trio"

    # OpenAI
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL_MASTERMIND: str = "gpt-4o"
    OPENAI_MODEL_WORKHORSE: str = "gpt-4o"
    OPENAI_MODEL_DEVILS_ADVOCATE: str = "gpt-4o"
    OPENAI_MODEL_ASSISTANT: str = "gpt-4o-mini"

    # n8n
    N8N_BASE_URL: str = ""
    N8N_WEBHOOK_INIT_URL: str = ""
    N8N_WEBHOOK_MODIFY_URL: str = ""
    N8N_API_KEY: str = ""
    N8N_WEBHOOK_SECRET: str = ""

    # Backend public URL for callbacks
    BACKEND_PUBLIC_URL: str = "http://localhost:8000"

    # SMTP Email
    SMTP_ENABLED: bool = False
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_USE_TLS: bool = True

    @property
    def sqlalchemy_database_url(self) -> str:
        url = self.DATABASE_URL.strip()
        if self.APP_ENV.lower() == "production" and url.startswith("sqlite"):
            raise RuntimeError("SQLite is not permitted when APP_ENV=production. Set DATABASE_URL to PostgreSQL.")
        if url.startswith("postgres://"):
            url = "postgresql+psycopg://" + url[len("postgres://"):]
        elif url.startswith("postgresql://") and "+psycopg" not in url:
            url = "postgresql+psycopg://" + url[len("postgresql://"):]
        return url

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def openai_configured(self) -> bool:
        return bool(self.OPENAI_API_KEY and not self.OPENAI_API_KEY.startswith("sk-your-"))

    @property
    def n8n_configured(self) -> bool:
        return bool(self.N8N_WEBHOOK_INIT_URL and self.N8N_WEBHOOK_SECRET)

    @property
    def smtp_configured(self) -> bool:
        return bool(self.SMTP_ENABLED and self.SMTP_HOST and self.SMTP_FROM_EMAIL)


@lru_cache
def get_settings() -> Settings:
    return Settings()
