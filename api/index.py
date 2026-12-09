"""Vercel Serverless Python entrypoint exposing the FastAPI application."""
from backend.app.main import app

__all__ = ["app"]
