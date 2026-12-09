import asyncio
from datetime import datetime, timezone
import json
import os
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
import httpx
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.agents.correction_controller import (
    event_to_context,
    execute_full_agent_pipeline,
    materialize_plan_to_db,
)
from app.agents.openai_agents import (
    run_devils_advocate,
    run_mastermind,
    run_workhorse_budget,
    run_workhorse_checklist,
    run_workhorse_parallel,
    run_workhorse_scheduler,
)
from app.api.deps import get_current_user, get_owned_event, verify_n8n_webhook
from app.core.config import get_settings
from app.database.session import SessionLocal, get_db
from app.models.models import (
    AgentLog,
    AuditReport,
    Budget,
    ChecklistItem,
    Event,
    EventExecution,
    Schedule,
    Task,
    User,
    WorkflowError,
)
from app.schemas.schemas import ExecutionResponse, ModifyPlanRequest
from app.services.email_service import send_notification_email
from app.services.plan_snapshot import create_plan_version
from app.validators.plan_validator import validate_event_plan

router = APIRouter(tags=["Executions & Orchestration"])


async def _run_direct_background(execution_id: str, event_id: str, user_id: str, instructions: str | None = None):
    db = SessionLocal()
    try:
        execution = db.query(EventExecution).filter(EventExecution.id == execution_id).first()
        event = db.query(Event).filter(Event.id == event_id).first()
        user = db.query(User).filter(User.id == user_id).first()
        if execution and event and user:
            await execute_full_agent_pipeline(db, event, execution, user, instructions)
    except Exception:
        # Already logged in execute_full_agent_pipeline
        pass
    finally:
        db.close()


async def _trigger_n8n_webhook(webhook_url: str, payload: Dict[str, Any], execution_id: str):
    settings = get_settings()
    headers = {"Content-Type": "application/json", "X-Webhook-Secret": settings.N8N_WEBHOOK_SECRET}
    if settings.N8N_API_KEY:
        headers["X-N8N-API-KEY"] = settings.N8N_API_KEY
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(webhook_url, json=payload, headers=headers)
            resp.raise_for_status()
    except Exception as exc:
        db = SessionLocal()
        try:
            ex = db.query(EventExecution).filter(EventExecution.id == execution_id).first()
            if ex:
                ex.execution_status = "failed"
                ex.current_activity = f"n8n webhook trigger failed: {str(exc)[:200]}"
                ex.completed_at = datetime.now(timezone.utc)
                db.add(
                    WorkflowError(
                        execution_id=execution_id,
                        workflow_name="WF-01/WF-07 Trigger",
                        error_message=str(exc),
                        error_details={"webhook_url": webhook_url},
                    )
                )
                ev = db.query(Event).filter(Event.id == ex.event_id).first()
                if ev:
                    ev.status = "failed"
                db.commit()
        finally:
            db.close()


@router.post("/events/{event_id}/generate", response_model=ExecutionResponse, status_code=status.HTTP_202_ACCEPTED)
async def generate_event_plan(
    background_tasks: BackgroundTasks,
    event: Event = Depends(get_owned_event),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if not settings.n8n_configured and not settings.openai_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Neither n8n nor OpenAI API key is configured. Configure OPENAI_API_KEY (and optionally n8n webhooks) in .env.",
        )

    mode = "n8n" if settings.n8n_configured else "direct"
    execution = EventExecution(
        event_id=event.id,
        execution_status="pending",
        current_agent="Mastermind",
        current_activity="Initializing event planning workflow",
        progress=5,
        correction_round=0,
        orchestration_mode=mode,
    )
    event.status = "generating"
    event.ai_validation_status = "pending"
    event.user_approval_status = "unapproved"
    db.add(execution)
    db.add(event)
    db.commit()
    db.refresh(execution)

    is_vercel = os.environ.get("VERCEL") == "1"
    if mode == "n8n":
        payload = {
            "execution_id": execution.id,
            "event": event_to_context(event),
            "user_id": current_user.id,
            "callback_base_url": settings.BACKEND_PUBLIC_URL.rstrip("/") + "/api/v1",
        }
        if is_vercel:
            await _trigger_n8n_webhook(settings.N8N_WEBHOOK_INIT_URL, payload, execution.id)
        else:
            background_tasks.add_task(_trigger_n8n_webhook, settings.N8N_WEBHOOK_INIT_URL, payload, execution.id)
    else:
        if is_vercel:
            await _run_direct_background(execution.id, event.id, current_user.id)
        else:
            background_tasks.add_task(_run_direct_background, execution.id, event.id, current_user.id)

    db.refresh(execution)
    return execution


@router.post("/events/{event_id}/modify", response_model=ExecutionResponse, status_code=status.HTTP_202_ACCEPTED)
async def request_ai_modification(
    payload: ModifyPlanRequest,
    background_tasks: BackgroundTasks,
    event: Event = Depends(get_owned_event),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if not settings.n8n_configured and not settings.openai_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="OpenAI API key is not configured.",
        )

    mode = "n8n" if (settings.n8n_configured and settings.N8N_WEBHOOK_MODIFY_URL) else "direct"
    execution = EventExecution(
        event_id=event.id,
        execution_status="pending",
        current_agent="Mastermind",
        current_activity="Applying requested plan modifications",
        progress=5,
        correction_round=0,
        orchestration_mode=mode,
    )
    event.status = "generating"
    event.user_approval_status = "changes_requested"
    db.add(execution)
    db.add(event)
    db.commit()
    db.refresh(execution)

    is_vercel = os.environ.get("VERCEL") == "1"
    if mode == "n8n":
        n8n_payload = {
            "execution_id": execution.id,
            "event": event_to_context(event),
            "modification_instructions": payload.instructions,
            "user_id": current_user.id,
            "callback_base_url": settings.BACKEND_PUBLIC_URL.rstrip("/") + "/api/v1",
        }
        if is_vercel:
            await _trigger_n8n_webhook(settings.N8N_WEBHOOK_MODIFY_URL, n8n_payload, execution.id)
        else:
            background_tasks.add_task(_trigger_n8n_webhook, settings.N8N_WEBHOOK_MODIFY_URL, n8n_payload, execution.id)
    else:
        if is_vercel:
            await _run_direct_background(execution.id, event.id, current_user.id, payload.instructions)
        else:
            background_tasks.add_task(
                _run_direct_background, execution.id, event.id, current_user.id, payload.instructions
            )

    db.refresh(execution)
    return execution


@router.get("/events/{event_id}/executions", response_model=List[ExecutionResponse])
def list_event_executions(event: Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    return (
        db.query(EventExecution)
        .filter(EventExecution.event_id == event.id)
        .order_by(EventExecution.started_at.desc())
        .all()
    )


@router.get("/executions/{execution_id}", response_model=ExecutionResponse)
def get_execution(
    execution_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    execution = db.query(EventExecution).filter(EventExecution.id == execution_id).first()
    if not execution:
        raise HTTPException(status_code=404, detail="Execution not found")
    event = db.query(Event).filter(Event.id == execution.event_id).first()
    if not event or event.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this execution")
    return execution


@router.get("/executions/{execution_id}/stream")
async def stream_execution_status(
    execution_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    execution = db.query(EventExecution).filter(EventExecution.id == execution_id).first()
    if not execution:
        raise HTTPException(status_code=404, detail="Execution not found")
    event = db.query(Event).filter(Event.id == execution.event_id).first()
    if not event or event.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    async def event_generator():
        while True:
            session = SessionLocal()
            try:
                ex = session.query(EventExecution).filter(EventExecution.id == execution_id).first()
                if not ex:
                    break
                data = ExecutionResponse.model_validate(ex).model_dump(mode="json")
                yield f"data: {json.dumps(data)}\n\n"
                if ex.execution_status in ("completed", "failed", "needs_attention"):
                    break
            finally:
                session.close()
            await asyncio.sleep(1.5)

    return StreamingResponse(event_generator(), media_type="text/event-stream")


# =============================================================================
# Authenticated n8n Workflow Callbacks & Agent Runners
# =============================================================================
class N8nStatusCallback(BaseModel):
    execution_id: str
    execution_status: Optional[str] = None
    current_agent: Optional[str] = None
    current_activity: Optional[str] = None
    progress: Optional[int] = None
    correction_round: Optional[int] = None
    log_agent: Optional[str] = None
    log_activity: Optional[str] = None
    log_status: Optional[str] = None
    output_summary: Optional[Dict[str, Any]] = None


class N8nFinalizeCallback(BaseModel):
    execution_id: str
    mastermind_output: Dict[str, Any]
    workhorse_output: Dict[str, Any]
    audit_findings: List[Dict[str, Any]] = []
    correction_round: int = 1
    change_summary: str = "n8n Orchestrated Agent Trio Plan"


class N8nErrorCallback(BaseModel):
    execution_id: str
    workflow_name: str
    error_message: str
    error_details: Optional[Dict[str, Any]] = None
    retry_count: int = 0


@router.post("/webhooks/n8n/status", dependencies=[Depends(verify_n8n_webhook)])
def n8n_status_callback(payload: N8nStatusCallback, db: Session = Depends(get_db)):
    ex = db.query(EventExecution).filter(EventExecution.id == payload.execution_id).first()
    if not ex:
        raise HTTPException(status_code=404, detail="Execution not found")
    if payload.execution_status is not None:
        ex.execution_status = payload.execution_status
    if payload.current_agent is not None:
        ex.current_agent = payload.current_agent
    if payload.current_activity is not None:
        ex.current_activity = payload.current_activity
    if payload.progress is not None:
        ex.progress = payload.progress
    if payload.correction_round is not None:
        ex.correction_round = payload.correction_round
    if payload.log_agent and payload.log_activity:
        db.add(
            AgentLog(
                execution_id=ex.id,
                agent_name=payload.log_agent,
                activity=payload.log_activity,
                status=payload.log_status or "completed",
                output_summary=payload.output_summary,
                completed_at=datetime.now(timezone.utc),
            )
        )
    db.add(ex)
    db.commit()
    return {"ok": True}


@router.post("/webhooks/n8n/agent-run/{agent_name}", dependencies=[Depends(verify_n8n_webhook)])
async def n8n_run_agent_endpoint(
    agent_name: str,
    body: Dict[str, Any],
):
    """Allows n8n workflows (WF-02..WF-05) to invoke Agent Trio's structured OpenAI agents securely."""
    event_ctx = body.get("event", {})
    feedback = body.get("feedback")
    if agent_name == "mastermind":
        return await run_mastermind(event_ctx, feedback)
    if agent_name == "workhorse":
        return await run_workhorse_parallel(event_ctx, body.get("mastermind_output", {}))
    if agent_name == "workhorse_scheduler":
        return await run_workhorse_scheduler(event_ctx, body.get("mastermind_output", {}), feedback)
    if agent_name == "workhorse_budget":
        return await run_workhorse_budget(event_ctx, body.get("mastermind_output", {}), feedback)
    if agent_name == "workhorse_checklist":
        return await run_workhorse_checklist(event_ctx, body.get("mastermind_output", {}), feedback)
    if agent_name == "devils_advocate":
        return await run_devils_advocate(
            event_ctx, body.get("mastermind_output", {}), body.get("workhorse_output", {})
        )
    raise HTTPException(status_code=400, detail=f"Unknown agent_name: {agent_name}")


@router.post("/webhooks/n8n/finalize", dependencies=[Depends(verify_n8n_webhook)])
def n8n_finalize_callback(payload: N8nFinalizeCallback, db: Session = Depends(get_db)):
    ex = db.query(EventExecution).filter(EventExecution.id == payload.execution_id).first()
    if not ex:
        raise HTTPException(status_code=404, detail="Execution not found")
    event = db.query(Event).filter(Event.id == ex.event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    user = db.query(User).filter(User.id == event.user_id).first()

    ex.mastermind_output = payload.mastermind_output
    ex.workhorse_output = payload.workhorse_output
    ex.correction_round = payload.correction_round

    for idx, f in enumerate(payload.audit_findings):
        db.add(
            AuditReport(
                execution_id=ex.id,
                finding_id=str(f.get("finding_id") or f"DA-{idx + 1}"),
                round_number=payload.correction_round,
                category=str(f.get("category", "general")),
                severity=str(f.get("severity", "Medium")),
                affected_component=str(f.get("affected_component", "general")),
                finding=str(f.get("description", "")),
                suggested_correction=str(f.get("suggested_correction", "")),
                correction_status=str(f.get("correction_status", "open")),
            )
        )

    materialize_plan_to_db(db, event, payload.mastermind_output, payload.workhorse_output)
    tasks = db.query(Task).filter(Task.event_id == event.id).all()
    schedules = db.query(Schedule).filter(Schedule.event_id == event.id).all()
    budgets = db.query(Budget).filter(Budget.event_id == event.id).all()
    checklist = db.query(ChecklistItem).filter(ChecklistItem.event_id == event.id).all()
    validation = validate_event_plan(event, tasks, schedules, budgets, checklist)

    unresolved_critical = any(
        str(f.get("severity", "")).lower() == "critical" and str(f.get("correction_status", "open")) == "open"
        for f in payload.audit_findings
    )
    needs_attention = unresolved_critical or not validation.valid
    event.ai_validation_status = "needs_attention" if needs_attention else "passed"
    event.status = "needs_attention" if needs_attention else "pending_approval"
    event.user_approval_status = "unapproved"

    ex.execution_status = "needs_attention" if needs_attention else "completed"
    ex.current_agent = None
    ex.current_activity = (
        "Completed with items requiring attention" if needs_attention else "Completed and ready for user approval"
    )
    ex.progress = 100
    ex.completed_at = datetime.now(timezone.utc)

    create_plan_version(db, event, user.id if user else None, payload.change_summary)
    db.commit()

    if user:
        send_notification_email(
            to_email=user.email,
            subject=f"{'Action Needed' if needs_attention else 'Plan Ready'}: {event.event_name}",
            body_text=f"Agent Trio finished planning '{event.event_name}'. Status: {event.status}.",
            notification_type="needs_attention" if needs_attention else "ready_for_approval",
            user_preferences=user.notification_preferences,
        )
    return {"ok": True, "validation": validation.model_dump()}


@router.post("/webhooks/n8n/error", dependencies=[Depends(verify_n8n_webhook)])
def n8n_error_callback(payload: N8nErrorCallback, db: Session = Depends(get_db)):
    ex = db.query(EventExecution).filter(EventExecution.id == payload.execution_id).first()
    if not ex:
        raise HTTPException(status_code=404, detail="Execution not found")
    ex.execution_status = "failed"
    ex.current_activity = f"Workflow {payload.workflow_name} failed: {payload.error_message[:200]}"
    ex.completed_at = datetime.now(timezone.utc)
    db.add(
        WorkflowError(
            execution_id=ex.id,
            workflow_name=payload.workflow_name,
            error_message=payload.error_message,
            error_details=payload.error_details,
            retry_count=payload.retry_count,
        )
    )
    ev = db.query(Event).filter(Event.id == ex.event_id).first()
    if ev:
        ev.status = "failed"
        user = db.query(User).filter(User.id == ev.user_id).first()
        if user:
            send_notification_email(
                to_email=user.email,
                subject=f"Execution Failed: {ev.event_name}",
                body_text=f"Workflow {payload.workflow_name} failed: {payload.error_message}",
                notification_type="execution_failures",
                user_preferences=user.notification_preferences,
            )
    db.commit()
    return {"ok": True}
