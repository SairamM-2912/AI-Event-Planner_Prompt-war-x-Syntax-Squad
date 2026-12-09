from email.message import EmailMessage
import logging
import smtplib
from typing import Dict

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def send_notification_email(
    to_email: str,
    subject: str,
    body_text: str,
    notification_type: str,
    user_preferences: Dict[str, bool] | None = None,
) -> Dict[str, str | bool]:
    """Send an email via SMTP only when configured and enabled in user preferences.
    Never reports sent=True unless SMTP server accepts the message.
    """
    prefs = user_preferences or {}
    if notification_type in prefs and not prefs.get(notification_type, True):
        return {"sent": False, "reason": f"User disabled '{notification_type}' notifications."}

    settings = get_settings()
    if not settings.smtp_configured:
        return {"sent": False, "reason": "SMTP is not configured on the server."}

    msg = EmailMessage()
    msg["Subject"] = f"[Agent Trio] {subject}"
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = to_email
    msg.set_content(body_text)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            refused = server.send_message(msg)
            if refused:
                return {"sent": False, "reason": f"Recipient refused: {list(refused.keys())}"}
        return {"sent": True, "reason": "Delivered to SMTP server."}
    except Exception as exc:
        logger.warning("Failed to send notification email: %s", exc)
        return {"sent": False, "reason": str(exc)}
