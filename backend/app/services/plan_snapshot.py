from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.orm import Session

from app.models.models import AuditReport, Budget, ChecklistItem, Event, EventExecution, PlanVersion, Schedule, Task


def create_plan_version(
    db: Session,
    event: Event,
    user_id: Optional[str],
    change_summary: str,
) -> PlanVersion:
    latest = (
        db.query(PlanVersion)
        .filter(PlanVersion.event_id == event.id)
        .order_by(PlanVersion.version_number.desc())
        .first()
    )
    next_version = (latest.version_number + 1) if latest else 1

    tasks = db.query(Task).filter(Task.event_id == event.id).all()
    schedules = db.query(Schedule).filter(Schedule.event_id == event.id).all()
    budgets = db.query(Budget).filter(Budget.event_id == event.id).all()
    checklist = db.query(ChecklistItem).filter(ChecklistItem.event_id == event.id).all()

    latest_exec = (
        db.query(EventExecution)
        .filter(EventExecution.event_id == event.id)
        .order_by(EventExecution.started_at.desc())
        .first()
    )
    audits = (
        db.query(AuditReport)
        .filter(AuditReport.execution_id == latest_exec.id).all()
        if latest_exec
        else []
    )

    plan_data = {
        "event": {
            "event_name": event.event_name,
            "event_category": event.event_category,
            "event_date": event.event_date.isoformat() if event.event_date else None,
            "end_date": event.end_date.isoformat() if event.end_date else None,
            "venue": event.venue,
            "location": event.location,
            "format": event.format,
            "budget": float(event.budget or 0),
            "currency": event.currency,
            "attendee_count": event.attendee_count,
            "status": event.status,
            "ai_validation_status": event.ai_validation_status,
            "user_approval_status": event.user_approval_status,
        },
        "tasks": [
            {
                "id": t.id,
                "title": t.title,
                "phase": t.phase,
                "priority": t.priority,
                "due_date": t.due_date.isoformat() if t.due_date else None,
                "assigned_to": t.assigned_to,
                "status": t.status,
                "dependencies": t.dependencies,
            }
            for t in tasks
        ],
        "schedules": [
            {
                "id": s.id,
                "title": s.title,
                "start_time": s.start_time.isoformat(),
                "end_time": s.end_time.isoformat(),
                "duration": s.duration,
                "is_milestone": s.is_milestone,
                "status": s.status,
            }
            for s in schedules
        ],
        "budgets": [
            {
                "id": b.id,
                "category": b.category,
                "item_name": b.item_name,
                "estimated_amount": float(b.estimated_amount or 0),
                "actual_amount": float(b.actual_amount or 0),
                "is_contingency": b.is_contingency,
            }
            for b in budgets
        ],
        "checklist_items": [
            {
                "id": c.id,
                "title": c.title,
                "priority": c.priority,
                "due_date": c.due_date.isoformat() if c.due_date else None,
                "assigned_to": c.assigned_to,
                "status": c.status,
            }
            for c in checklist
        ],
        "audit_summary": [
            {
                "finding_id": a.finding_id,
                "severity": a.severity,
                "category": a.category,
                "finding": a.finding,
                "correction_status": a.correction_status,
            }
            for a in audits
        ],
        "snapshot_at": datetime.now(timezone.utc).isoformat(),
    }

    version = PlanVersion(
        event_id=event.id,
        version_number=next_version,
        plan_data=plan_data,
        change_summary=change_summary,
        updated_by=user_id,
    )
    db.add(version)
    db.flush()
    return version
