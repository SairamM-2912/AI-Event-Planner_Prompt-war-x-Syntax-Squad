from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List
from sqlalchemy.orm import Session

from app.agents.openai_agents import (
    run_devils_advocate,
    run_mastermind,
    run_workhorse_budget,
    run_workhorse_checklist,
    run_workhorse_parallel,
    run_workhorse_scheduler,
)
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
from app.services.email_service import send_notification_email
from app.services.plan_snapshot import create_plan_version
from app.validators.plan_validator import validate_event_plan

MAX_CORRECTION_ROUNDS = 3


def event_to_context(event: Event) -> Dict[str, Any]:
    return {
        "id": event.id,
        "event_name": event.event_name,
        "event_category": event.event_category,
        "custom_event_type": event.custom_event_type,
        "description": event.description,
        "event_date": event.event_date.isoformat() if event.event_date else None,
        "end_date": event.end_date.isoformat() if event.end_date else None,
        "duration": event.duration,
        "venue": event.venue,
        "location": event.location,
        "format": event.format,
        "budget": float(event.budget or 0),
        "currency": event.currency,
        "budget_flexibility": event.budget_flexibility,
        "attendee_count": event.attendee_count,
        "preferences": event.preferences or {},
    }


def _parse_dt(val: Any, fallback: datetime) -> datetime:
    if isinstance(val, datetime):
        return val
    if isinstance(val, str) and val.strip():
        try:
            dt = datetime.fromisoformat(val.replace("Z", "+00:00"))
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except ValueError:
            pass
    return fallback


def materialize_plan_to_db(
    db: Session,
    event: Event,
    mastermind_output: Dict[str, Any],
    workhorse_output: Dict[str, Any],
) -> None:
    """Persist validated AI outputs into relational tables (replacing prior draft items for this event)."""
    db.query(Schedule).filter(Schedule.event_id == event.id).delete()
    db.query(ChecklistItem).filter(ChecklistItem.event_id == event.id).delete()
    db.query(Budget).filter(Budget.event_id == event.id).delete()
    db.query(Task).filter(Task.event_id == event.id).delete()
    db.flush()

    base_date = event.event_date or (datetime.now(timezone.utc) + timedelta(days=14))
    if base_date.tzinfo is None:
        base_date = base_date.replace(tzinfo=timezone.utc)

    task_map: Dict[str, Task] = {}
    for t in mastermind_output.get("tasks", []):
        title = str(t.get("title", "Untitled Task"))[:220]
        offset = int(t.get("due_offset_days", -3) or -3)
        prio = str(t.get("priority", "medium")).lower()
        if prio not in ("critical", "high", "medium", "low"):
            prio = "medium"
        task = Task(
            event_id=event.id,
            title=title,
            description=t.get("description"),
            phase=t.get("phase"),
            priority=prio,
            due_date=base_date + timedelta(days=offset),
            assigned_to=t.get("assigned_to"),
            status="pending",
            dependencies=list(t.get("dependencies") or []),
        )
        db.add(task)
        db.flush()
        task_map[title.lower()] = task

    sched_data = workhorse_output.get("scheduler", {})
    for idx, s in enumerate(sched_data.get("timeline", [])):
        default_start = base_date + timedelta(hours=idx)
        start_dt = _parse_dt(s.get("start_time"), default_start)
        dur = max(15, int(s.get("duration_minutes", 60) or 60))
        end_dt = _parse_dt(s.get("end_time"), start_dt + timedelta(minutes=dur))
        if end_dt <= start_dt:
            end_dt = start_dt + timedelta(minutes=dur)
        linked_title = str(s.get("linked_task_title") or "").lower()
        linked_task = task_map.get(linked_title)
        db.add(
            Schedule(
                event_id=event.id,
                task_id=linked_task.id if linked_task else None,
                title=str(s.get("title", f"Session {idx + 1}"))[:220],
                start_time=start_dt,
                end_time=end_dt,
                duration=int((end_dt - start_dt).total_seconds() // 60) or dur,
                is_milestone=bool(s.get("is_milestone", False)),
                status="scheduled",
            )
        )

    budget_data = workhorse_output.get("budget", {})
    for b in budget_data.get("items", []):
        est = max(0.0, float(b.get("estimated_amount", 0) or 0))
        cat = str(b.get("category", "Other"))[:100]
        is_cont = bool(b.get("is_contingency", False)) or "contingency" in cat.lower()
        db.add(
            Budget(
                event_id=event.id,
                category=cat,
                item_name=str(b.get("item_name", "Expense Item"))[:200],
                estimated_amount=est,
                actual_amount=0.0,
                is_contingency=is_cont,
                notes=b.get("notes"),
            )
        )

    chk_data = workhorse_output.get("checklist", {})
    for c in chk_data.get("checklist_items", []):
        offset = int(c.get("due_offset_days", -2) or -2)
        prio = str(c.get("priority", "medium")).lower()
        if prio not in ("critical", "high", "medium", "low"):
            prio = "medium"
        db.add(
            ChecklistItem(
                event_id=event.id,
                title=str(c.get("title", "Checklist Task"))[:220],
                description=c.get("description"),
                due_date=base_date + timedelta(days=offset),
                priority=prio,
                assigned_to=c.get("assigned_to"),
                dependencies=list(c.get("dependencies") or []),
                status="pending",
            )
        )
    db.flush()


def _log_step(
    db: Session,
    execution: EventExecution,
    agent_name: str,
    activity: str,
    status: str,
    output_summary: Dict[str, Any] | None = None,
) -> AgentLog:
    log = AgentLog(
        execution_id=execution.id,
        agent_name=agent_name,
        activity=activity,
        status=status,
        output_summary=output_summary,
        completed_at=datetime.now(timezone.utc) if status in ("completed", "failed") else None,
    )
    db.add(log)
    db.flush()
    return log


async def execute_full_agent_pipeline(
    db: Session,
    event: Event,
    execution: EventExecution,
    user: User,
    modification_instructions: str | None = None,
) -> EventExecution:
    """Run Mastermind -> Workhorse -> Devil's Advocate -> Correction Controller (max 3 rounds) -> Finalize."""
    ctx = event_to_context(event)
    if modification_instructions:
        ctx["user_modification_request"] = modification_instructions

    try:
        # 1. Mastermind
        execution.execution_status = "running"
        execution.current_agent = "Mastermind"
        execution.current_activity = "Analyzing event requirements and generating strategic phases"
        execution.progress = 15
        db.commit()

        mastermind_out = await run_mastermind(ctx)
        execution.mastermind_output = mastermind_out
        _log_step(
            db,
            execution,
            "Mastermind",
            "Generated strategic event phases, tasks, and risk observations",
            "completed",
            {
                "phases": len(mastermind_out.get("planning_phases", [])),
                "tasks": len(mastermind_out.get("tasks", [])),
            },
        )

        # 2. Workhorse (parallel)
        execution.current_agent = "Workhorse"
        execution.current_activity = "Generating schedule, budget, and operational checklist in parallel"
        execution.progress = 40
        db.commit()

        workhorse_out = await run_workhorse_parallel(ctx, mastermind_out)
        execution.workhorse_output = workhorse_out
        _log_step(
            db,
            execution,
            "Workhorse",
            "Generated timeline, itemized budget, and checklist",
            "completed",
            {
                "schedule_entries": len(workhorse_out.get("scheduler", {}).get("timeline", [])),
                "budget_items": len(workhorse_out.get("budget", {}).get("items", [])),
                "checklist_items": len(workhorse_out.get("checklist", {}).get("checklist_items", [])),
            },
        )

        # 3. Devil's Advocate + Correction Controller (max 3 rounds)
        unresolved_critical = False
        for round_num in range(1, MAX_CORRECTION_ROUNDS + 1):
            execution.correction_round = round_num
            execution.current_agent = "Devil's Advocate"
            execution.current_activity = f"Auditing plan outputs (Round {round_num}/{MAX_CORRECTION_ROUNDS})"
            execution.progress = min(55 + round_num * 10, 85)
            db.commit()

            audit_out = await run_devils_advocate(ctx, mastermind_out, workhorse_out)
            findings = audit_out.get("findings", [])

            for idx, f in enumerate(findings):
                db.add(
                    AuditReport(
                        execution_id=execution.id,
                        finding_id=str(f.get("finding_id") or f"DA-R{round_num}-{idx + 1}"),
                        round_number=round_num,
                        category=str(f.get("category", "general")),
                        severity=str(f.get("severity", "Medium")),
                        affected_component=str(f.get("affected_component", "general")),
                        finding=str(f.get("description", "")),
                        suggested_correction=str(f.get("suggested_correction", "")),
                        correction_status="open",
                    )
                )

            actionable = [f for f in findings if str(f.get("severity", "")).lower() in ("critical", "high")]
            _log_step(
                db,
                execution,
                "Devil's Advocate",
                f"Audit round {round_num} found {len(findings)} findings ({len(actionable)} critical/high)",
                "completed",
                {"total_findings": len(findings), "actionable": len(actionable)},
            )

            if not actionable:
                unresolved_critical = False
                break

            if round_num == MAX_CORRECTION_ROUNDS:
                unresolved_critical = any(
                    str(f.get("severity", "")).lower() == "critical" for f in actionable
                )
                break

            # Correction Controller routes only affected components
            execution.current_agent = "Correction Controller"
            execution.current_activity = f"Routing {len(actionable)} findings for targeted regeneration"
            db.commit()

            by_comp: Dict[str, List[Dict[str, Any]]] = {}
            for f in actionable:
                comp = str(f.get("affected_component", "general")).lower()
                by_comp.setdefault(comp, []).append(f)

            if "mastermind" in by_comp:
                mastermind_out = await run_mastermind(ctx, by_comp["mastermind"])
                execution.mastermind_output = mastermind_out
            if "scheduler" in by_comp:
                workhorse_out["scheduler"] = await run_workhorse_scheduler(
                    ctx, mastermind_out, by_comp["scheduler"]
                )
            if "budget" in by_comp:
                workhorse_out["budget"] = await run_workhorse_budget(
                    ctx, mastermind_out, by_comp["budget"]
                )
            if "checklist" in by_comp:
                workhorse_out["checklist"] = await run_workhorse_checklist(
                    ctx, mastermind_out, by_comp["checklist"]
                )
            execution.workhorse_output = workhorse_out

            # Mark round findings resolved/addressed
            db.query(AuditReport).filter(
                AuditReport.execution_id == execution.id,
                AuditReport.round_number == round_num,
                AuditReport.correction_status == "open",
            ).update({"correction_status": "resolved"})

            _log_step(
                db,
                execution,
                "Correction Controller",
                f"Regenerated affected components: {', '.join(by_comp.keys())}",
                "completed",
                {"components": list(by_comp.keys()), "round": round_num},
            )

        # 4. Materialize & deterministic backend validation
        execution.current_agent = "Backend Validator"
        execution.current_activity = "Persisting plan and running deterministic backend validation"
        execution.progress = 92
        materialize_plan_to_db(db, event, mastermind_out, workhorse_out)

        tasks = db.query(Task).filter(Task.event_id == event.id).all()
        schedules = db.query(Schedule).filter(Schedule.event_id == event.id).all()
        budgets = db.query(Budget).filter(Budget.event_id == event.id).all()
        checklist = db.query(ChecklistItem).filter(ChecklistItem.event_id == event.id).all()
        validation = validate_event_plan(event, tasks, schedules, budgets, checklist)

        needs_attention = unresolved_critical or not validation.valid
        event.ai_validation_status = "needs_attention" if needs_attention else "passed"
        event.status = "needs_attention" if needs_attention else "pending_approval"
        event.user_approval_status = "unapproved"

        execution.execution_status = "needs_attention" if needs_attention else "completed"
        execution.current_agent = None
        execution.current_activity = (
            "Completed with items requiring attention" if needs_attention else "Completed and ready for user approval"
        )
        execution.progress = 100
        execution.completed_at = datetime.now(timezone.utc)

        _log_step(
            db,
            execution,
            "Backend Validator",
            "Deterministic validation finished",
            "completed" if validation.valid else "needs_attention",
            {"valid": validation.valid, "issue_count": len(validation.issues)},
        )

        create_plan_version(
            db,
            event,
            user.id,
            "AI Modification" if modification_instructions else "Initial AI Agent Trio Generation",
        )
        db.commit()
        db.refresh(execution)

        notif_type = "needs_attention" if needs_attention else "ready_for_approval"
        send_notification_email(
            to_email=user.email,
            subject=f"{'Action Needed' if needs_attention else 'Plan Ready'}: {event.event_name}",
            body_text=(
                f"Agent Trio finished planning '{event.event_name}'.\n"
                f"Status: {event.status}\nValidation: {event.ai_validation_status}"
            ),
            notification_type=notif_type,
            user_preferences=user.notification_preferences,
        )
        return execution

    except Exception as exc:
        db.rollback()
        execution = db.query(EventExecution).filter(EventExecution.id == execution.id).first()
        event = db.query(Event).filter(Event.id == event.id).first()
        if execution:
            execution.execution_status = "failed"
            execution.current_activity = f"Execution failed: {str(exc)[:220]}"
            execution.completed_at = datetime.now(timezone.utc)
            db.add(
                WorkflowError(
                    execution_id=execution.id,
                    workflow_name="Agent Pipeline",
                    error_message=str(exc),
                    error_details={"type": type(exc).__name__},
                )
            )
            _log_step(db, execution, execution.current_agent or "System", str(exc)[:280], "failed")
        if event:
            event.status = "failed"
            event.ai_validation_status = "failed"
        db.commit()
        send_notification_email(
            to_email=user.email,
            subject=f"Execution Failed: {event.event_name if event else 'Event'}",
            body_text=f"Event generation failed with error: {exc}",
            notification_type="execution_failures",
            user_preferences=user.notification_preferences,
        )
        raise
