from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.agents.correction_controller import event_to_context
from app.agents.openai_agents import run_event_assistant
from app.api.deps import get_current_user
from app.core.config import get_settings
from app.database.session import get_db
from app.models.models import Budget, ChecklistItem, Event, Schedule, Task, User
from app.schemas.schemas import AssistantQueryRequest, AssistantQueryResponse

router = APIRouter(prefix="/assistant", tags=["AI Assistant"])


@router.post("/query", response_model=AssistantQueryResponse)
async def query_assistant(
    payload: AssistantQueryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == payload.event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    if event.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this event")

    settings = get_settings()
    if not settings.openai_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="OpenAI API key is not configured.",
        )

    tasks = db.query(Task).filter(Task.event_id == event.id).all()
    schedules = db.query(Schedule).filter(Schedule.event_id == event.id).all()
    budgets = db.query(Budget).filter(Budget.event_id == event.id).all()
    checklist = db.query(ChecklistItem).filter(ChecklistItem.event_id == event.id).all()

    ctx = {
        "event": event_to_context(event),
        "tasks": [{"title": t.title, "priority": t.priority, "status": t.status} for t in tasks],
        "schedule_count": len(schedules),
        "budget_total_estimated": sum(float(b.estimated_amount or 0) for b in budgets),
        "checklist_completed": sum(1 for c in checklist if c.status == "completed"),
        "checklist_total": len(checklist),
    }
    res = await run_event_assistant(ctx, payload.message, payload.history)
    return AssistantQueryResponse(**res)
