from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_owned_event
from app.database.session import get_db
from app.models.models import (
    AuditReport,
    Budget,
    ChecklistItem,
    Event,
    EventExecution,
    PlanVersion,
    Schedule,
    Task,
    User,
)
from app.schemas.schemas import (
    BudgetCreate,
    BudgetResponse,
    BudgetUpdate,
    ChecklistCreate,
    ChecklistResponse,
    ChecklistUpdate,
    EventCreate,
    EventResponse,
    EventUpdate,
    PlanVersionResponse,
    ScheduleCreate,
    ScheduleResponse,
    ScheduleUpdate,
    TaskCreate,
    TaskResponse,
    TaskUpdate,
    ValidationResultResponse,
)
from app.services.email_service import send_notification_email
from app.services.pdf_service import generate_event_pdf
from app.services.plan_snapshot import create_plan_version
from app.validators.plan_validator import validate_event_plan

router = APIRouter(prefix="/events", tags=["Events"])


def _utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


@router.get("/dashboard/summary")
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    events = (
        db.query(Event)
        .filter(Event.user_id == current_user.id)
        .order_by(Event.updated_at.desc())
        .all()
    )
    now = datetime.now(timezone.utc)
    total_events = len(events)
    upcoming_events = sum(
        1
        for e in events
        if e.event_date
        and (e.event_date.replace(tzinfo=timezone.utc) if e.event_date.tzinfo is None else e.event_date) >= now
        and e.status != "completed"
    )
    completed_events = sum(1 for e in events if e.status == "completed")
    draft_events = sum(1 for e in events if e.status == "draft")
    pending_approvals = sum(
        1
        for e in events
        if e.status in ("pending_approval", "needs_attention") and e.user_approval_status != "approved"
    )

    event_ids = [e.id for e in events]
    budgets = db.query(Budget).filter(Budget.event_id.in_(event_ids)).all() if event_ids else []
    total_allocated_budget = sum(float(e.budget or 0) for e in events)
    total_estimated_spend = sum(float(b.estimated_amount or 0) for b in budgets)
    total_actual_spend = sum(float(b.actual_amount or 0) for b in budgets)

    recent_executions = (
        db.query(EventExecution)
        .filter(EventExecution.event_id.in_(event_ids))
        .order_by(EventExecution.started_at.desc())
        .limit(8)
        .all()
        if event_ids
        else []
    )
    event_name_map = {e.id: e.event_name for e in events}

    return {
        "counts": {
            "total_events": total_events,
            "upcoming_events": upcoming_events,
            "completed_events": completed_events,
            "draft_events": draft_events,
            "pending_approvals": pending_approvals,
        },
        "budget_overview": {
            "total_allocated": round(total_allocated_budget, 2),
            "total_estimated": round(total_estimated_spend, 2),
            "total_actual": round(total_actual_spend, 2),
        },
        "status_breakdown": {
            status_val: sum(1 for e in events if e.status == status_val)
            for status_val in sorted({e.status for e in events})
        },
        "recent_activity": [
            {
                "execution_id": ex.id,
                "event_id": ex.event_id,
                "event_name": event_name_map.get(ex.event_id, "Event"),
                "execution_status": ex.execution_status,
                "current_agent": ex.current_agent,
                "progress": ex.progress,
                "started_at": ex.started_at,
            }
            for ex in recent_executions
        ],
    }


@router.get("", response_model=List[EventResponse])
def list_events(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Event).filter(Event.user_id == current_user.id)
    if category:
        query = query.filter(Event.event_category == category)
    if status_filter:
        query = query.filter(Event.status == status_filter)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            (Event.event_name.ilike(pattern)) | (Event.description.ilike(pattern)) | (Event.location.ilike(pattern))
        )
    return query.order_by(Event.updated_at.desc()).all()


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.event_date and payload.end_date and payload.end_date < payload.event_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="End date cannot be earlier than start date",
        )
    event = Event(
        user_id=current_user.id,
        **payload.model_dump(),
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.get("/{event_id}", response_model=EventResponse)
def get_event(event: Event = Depends(get_owned_event)):
    return event


@router.patch("/{event_id}", response_model=EventResponse)
def update_event(
    payload: EventUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    updates = payload.model_dump(exclude_unset=True)
    new_start = _utc(updates.get("event_date", event.event_date))
    new_end = _utc(updates.get("end_date", event.end_date))
    if new_start and new_end and new_end < new_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="End date cannot be earlier than start date",
        )
    for k, v in updates.items():
        setattr(event, k, v)
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    db.delete(event)
    db.commit()


# --- Tasks ---
@router.get("/{event_id}/tasks", response_model=List[TaskResponse])
def list_tasks(event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    return db.query(Task).filter(Task.event_id == event.id).order_by(Task.created_at.asc()).all()


@router.post("/{event_id}/tasks", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    task = Task(event_id=event.id, **payload.model_dump())
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/{event_id}/tasks/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: str,
    payload: TaskUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    task = db.query(Task).filter(Task.id == task_id, Task.event_id == event.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(task, k, v)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{event_id}/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: str, event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id, Task.event_id == event.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()


# --- Schedules ---
@router.get("/{event_id}/schedules", response_model=List[ScheduleResponse])
def list_schedules(event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    return db.query(Schedule).filter(Schedule.event_id == event.id).order_by(Schedule.start_time.asc()).all()


@router.post("/{event_id}/schedules", response_model=ScheduleResponse, status_code=status.HTTP_201_CREATED)
def create_schedule(payload: ScheduleCreate, event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    if payload.end_time <= payload.start_time:
        raise HTTPException(status_code=422, detail="Schedule end_time must be after start_time")
    sched = Schedule(event_id=event.id, **payload.model_dump())
    db.add(sched)
    db.commit()
    db.refresh(sched)
    return sched


@router.patch("/{event_id}/schedules/{schedule_id}", response_model=ScheduleResponse)
def update_schedule(
    schedule_id: str,
    payload: ScheduleUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    sched = db.query(Schedule).filter(Schedule.id == schedule_id, Schedule.event_id == event.id).first()
    if not sched:
        raise HTTPException(status_code=404, detail="Schedule entry not found")
    updates = payload.model_dump(exclude_unset=True)
    new_start = _utc(updates.get("start_time", sched.start_time))
    new_end = _utc(updates.get("end_time", sched.end_time))
    if new_start and new_end and new_end <= new_start:
        raise HTTPException(status_code=422, detail="Schedule end_time must be after start_time")
    for k, v in updates.items():
        setattr(sched, k, v)
    db.add(sched)
    db.commit()
    db.refresh(sched)
    return sched


@router.delete("/{event_id}/schedules/{schedule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_schedule(schedule_id: str, event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    sched = db.query(Schedule).filter(Schedule.id == schedule_id, Schedule.event_id == event.id).first()
    if not sched:
        raise HTTPException(status_code=404, detail="Schedule entry not found")
    db.delete(sched)
    db.commit()


# --- Budgets ---
@router.get("/{event_id}/budgets", response_model=List[BudgetResponse])
def list_budgets(event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    return db.query(Budget).filter(Budget.event_id == event.id).order_by(Budget.category.asc()).all()


@router.post("/{event_id}/budgets", response_model=BudgetResponse, status_code=status.HTTP_201_CREATED)
def create_budget(payload: BudgetCreate, event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    item = Budget(event_id=event.id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/{event_id}/budgets/{budget_id}", response_model=BudgetResponse)
def update_budget(
    budget_id: str,
    payload: BudgetUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    item = db.query(Budget).filter(Budget.id == budget_id, Budget.event_id == event.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Budget item not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/{event_id}/budgets/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_budget(budget_id: str, event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    item = db.query(Budget).filter(Budget.id == budget_id, Budget.event_id == event.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Budget item not found")
    db.delete(item)
    db.commit()


# --- Checklist ---
@router.get("/{event_id}/checklist", response_model=List[ChecklistResponse])
def list_checklist(event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    return db.query(ChecklistItem).filter(ChecklistItem.event_id == event.id).order_by(ChecklistItem.created_at.asc()).all()


@router.post("/{event_id}/checklist", response_model=ChecklistResponse, status_code=status.HTTP_201_CREATED)
def create_checklist(payload: ChecklistCreate, event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    item = ChecklistItem(event_id=event.id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/{event_id}/checklist/{item_id}", response_model=ChecklistResponse)
def update_checklist(
    item_id: str,
    payload: ChecklistUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    item = db.query(ChecklistItem).filter(ChecklistItem.id == item_id, ChecklistItem.event_id == event.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Checklist item not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/{event_id}/checklist/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_checklist(item_id: str, event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    item = db.query(ChecklistItem).filter(ChecklistItem.id == item_id, ChecklistItem.event_id == event.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Checklist item not found")
    db.delete(item)
    db.commit()


# --- Validation, Versioning & Approval ---
@router.post("/{event_id}/validate", response_model=ValidationResultResponse)
def revalidate_plan(
    event: Event = Depends(get_owned_event),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tasks = db.query(Task).filter(Task.event_id == event.id).all()
    schedules = db.query(Schedule).filter(Schedule.event_id == event.id).all()
    budgets = db.query(Budget).filter(Budget.event_id == event.id).all()
    checklist = db.query(ChecklistItem).filter(ChecklistItem.event_id == event.id).all()

    result = validate_event_plan(event, tasks, schedules, budgets, checklist)
    event.ai_validation_status = "passed" if result.valid else "needs_attention"
    db.add(event)
    create_plan_version(db, event, current_user.id, "Manual plan edit & revalidation")
    db.commit()
    return result


@router.post("/{event_id}/approve", response_model=EventResponse)
def approve_event_plan(
    event: Event = Depends(get_owned_event),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tasks = db.query(Task).filter(Task.event_id == event.id).all()
    schedules = db.query(Schedule).filter(Schedule.event_id == event.id).all()
    budgets = db.query(Budget).filter(Budget.event_id == event.id).all()
    checklist = db.query(ChecklistItem).filter(ChecklistItem.event_id == event.id).all()

    validation = validate_event_plan(event, tasks, schedules, budgets, checklist)
    if not validation.valid:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "message": "Cannot approve plan while critical validation issues exist.",
                "issues": [i.model_dump() for i in validation.issues if i.severity == "Critical"],
            },
        )

    event.user_approval_status = "approved"
    event.status = "approved"
    event.approved_at = datetime.now(timezone.utc)
    db.add(event)
    create_plan_version(db, event, current_user.id, "User approved final event plan")
    db.commit()
    db.refresh(event)

    send_notification_email(
        to_email=current_user.email,
        subject=f"Plan Approved: {event.event_name}",
        body_text=f"Your event plan for '{event.event_name}' has been approved and saved.",
        notification_type="event_updates",
        user_preferences=current_user.notification_preferences,
    )
    return event


@router.get("/{event_id}/versions", response_model=List[PlanVersionResponse])
def list_plan_versions(event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    return (
        db.query(PlanVersion)
        .filter(PlanVersion.event_id == event.id)
        .order_by(PlanVersion.version_number.desc())
        .all()
    )


@router.get("/{event_id}/export/pdf")
def export_event_pdf(event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    tasks = db.query(Task).filter(Task.event_id == event.id).all()
    schedules = db.query(Schedule).filter(Schedule.event_id == event.id).order_by(Schedule.start_time.asc()).all()
    budgets = db.query(Budget).filter(Budget.event_id == event.id).all()
    checklist = db.query(ChecklistItem).filter(ChecklistItem.event_id == event.id).all()
    latest_exec = (
        db.query(EventExecution)
        .filter(EventExecution.event_id == event.id)
        .order_by(EventExecution.started_at.desc())
        .first()
    )
    audits = (
        db.query(AuditReport).filter(AuditReport.execution_id == latest_exec.id).all()
        if latest_exec
        else []
    )
    pdf_bytes = generate_event_pdf(event, tasks, schedules, budgets, checklist, audits)
    filename = f"agent-trio-{event.event_name.lower().replace(' ', '-')[:40]}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
