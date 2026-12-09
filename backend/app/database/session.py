import os
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


def get_engine():
    settings = get_settings()
    db_url = settings.sqlalchemy_database_url
    connect_args = {}
    kwargs = {"pool_pre_ping": True}
    if db_url.startswith("sqlite"):
        connect_args = {"check_same_thread": False}
    elif os.environ.get("VERCEL") == "1":
        # Serverless functions should not hold persistent idle connection pools
        kwargs["poolclass"] = NullPool
    return create_engine(
        db_url,
        connect_args=connect_args,
        **kwargs,
    )


engine = get_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
