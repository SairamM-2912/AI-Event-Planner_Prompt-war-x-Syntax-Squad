from datetime import datetime, timedelta, timezone
import hmac
import hashlib
from typing import Optional

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import get_settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(subject: str, expires_delta: Optional[timedelta] = None) -> str:
    settings = get_settings()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode = {"sub": subject, "exp": expire}
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> Optional[str]:
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        sub = payload.get("sub")
        return str(sub) if sub is not None else None
    except JWTError:
        return None


def verify_webhook_secret(provided_secret: Optional[str], raw_body: Optional[bytes] = None, provided_signature: Optional[str] = None) -> bool:
    """Verify incoming n8n webhook calls via shared secret header or HMAC-SHA256 signature."""
    settings = get_settings()
    expected = settings.N8N_WEBHOOK_SECRET
    if not expected:
        return False

    if provided_secret and hmac.compare_digest(provided_secret, expected):
        return True

    if provided_signature and raw_body is not None:
        computed = hmac.new(expected.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
        sig = provided_signature.removeprefix("sha256=")
        if hmac.compare_digest(sig, computed):
            return True

    return False
