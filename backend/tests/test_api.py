import os
from datetime import datetime, timedelta, timezone

os.environ["DATABASE_URL"] = "sqlite:///./test_agent_trio.db"
os.environ["N8N_WEBHOOK_SECRET"] = "test-webhook-secret-123"
os.environ["OPENAI_API_KEY"] = ""

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.database.session import Base, engine
from app.main import app

get_settings.cache_clear()


@pytest.fixture(autouse=True)
def setup_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


client = TestClient(app)


def register_user(name: str, email: str, password: str = "Password123!") -> str:
    res = client.post("/api/v1/auth/register", json={"name": name, "email": email, "password": password})
    assert res.status_code == 201, res.text
    return res.json()["access_token"]


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_auth_and_ownership_isolation():
    token_a = register_user("Alice", "alice@example.com")
    token_b = register_user("Bob", "bob@example.com")

    # Duplicate email blocked
    dup = client.post(
        "/api/v1/auth/register",
        json={"name": "Alice2", "email": "alice@example.com", "password": "Password123!"},
    )
    assert dup.status_code == 409

    # Create event as Alice
    ev = client.post(
        "/api/v1/events",
        headers=auth_headers(token_a),
        json={
            "event_name": "Tech Hackathon 2026",
            "event_category": "college",
            "description": "24-hour student hackathon with 200 participants",
            "budget": 5000,
            "currency": "USD",
            "attendee_count": 200,
            "format": "offline",
        },
    )
    assert ev.status_code == 201
    event_id = ev.json()["id"]

    # Bob cannot access Alice's event
    forbidden = client.get(f"/api/v1/events/{event_id}", headers=auth_headers(token_b))
    assert forbidden.status_code == 403


def test_validation_approval_versions_and_pdf():
    token = register_user("Planner", "planner@example.com")
    headers = auth_headers(token)

    ev = client.post(
        "/api/v1/events",
        headers=headers,
        json={
            "event_name": "Annual Summit",
            "event_category": "corporate",
            "description": "Executive leadership summit",
            "budget": 1000,
            "currency": "USD",
            "attendee_count": 50,
            "format": "hybrid",
        },
    ).json()
    eid = ev["id"]

    # Add overspending budget item -> should fail validation & block approval
    b_res = client.post(
        f"/api/v1/events/{eid}/budgets",
        headers=headers,
        json={
            "category": "Venue",
            "item_name": "Hall Rental",
            "estimated_amount": 1500,
            "actual_amount": 0,
            "is_contingency": False,
        },
    )
    assert b_res.status_code == 201
    budget_id = b_res.json()["id"]

    val_res = client.post(f"/api/v1/events/{eid}/validate", headers=headers)
    assert val_res.status_code == 200
    assert val_res.json()["valid"] is False
    assert any(i["code"] == "BUDGET_OVERSPEND" for i in val_res.json()["issues"])

    approve_blocked = client.post(f"/api/v1/events/{eid}/approve", headers=headers)
    assert approve_blocked.status_code == 422

    # Fix budget & add contingency + valid schedule + task
    client.patch(
        f"/api/v1/events/{eid}/budgets/{budget_id}",
        headers=headers,
        json={"estimated_amount": 800},
    )
    client.post(
        f"/api/v1/events/{eid}/budgets",
        headers=headers,
        json={
            "category": "Contingency",
            "item_name": "Reserve",
            "estimated_amount": 100,
            "actual_amount": 0,
            "is_contingency": True,
        },
    )
    start = datetime.now(timezone.utc) + timedelta(days=10)
    client.post(
        f"/api/v1/events/{eid}/schedules",
        headers=headers,
        json={
            "title": "Opening Keynote",
            "start_time": start.isoformat(),
            "end_time": (start + timedelta(hours=1)).isoformat(),
            "duration": 60,
            "is_milestone": True,
        },
    )

    approve_ok = client.post(f"/api/v1/events/{eid}/approve", headers=headers)
    assert approve_ok.status_code == 200
    assert approve_ok.json()["user_approval_status"] == "approved"
    assert approve_ok.json()["status"] == "approved"

    # Versions recorded
    versions = client.get(f"/api/v1/events/{eid}/versions", headers=headers)
    assert versions.status_code == 200
    assert len(versions.json()) >= 2

    # PDF export
    pdf = client.get(f"/api/v1/events/{eid}/export/pdf", headers=headers)
    assert pdf.status_code == 200
    assert pdf.headers["content-type"] == "application/pdf"
    assert pdf.content.startswith(b"%PDF")


def test_generate_without_openai_fails_cleanly_and_n8n_webhook_auth():
    token = register_user("Ops", "ops@example.com")
    headers = auth_headers(token)
    eid = client.post(
        "/api/v1/events",
        headers=headers,
        json={
            "event_name": "Demo Event",
            "event_category": "custom",
            "custom_event_type": "Meetup",
            "description": "Community meetup",
            "budget": 500,
            "attendee_count": 30,
        },
    ).json()["id"]

    # Without OpenAI or n8n configured, returns 503 (never simulates AI)
    gen = client.post(f"/api/v1/events/{eid}/generate", headers=headers)
    assert gen.status_code == 503

    # Webhook without secret is rejected
    bad_wh = client.post("/api/v1/webhooks/n8n/status", json={"execution_id": "x"})
    assert bad_wh.status_code == 401
