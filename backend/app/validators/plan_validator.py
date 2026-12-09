from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set

from app.models.models import Budget, ChecklistItem, Event, Schedule, Task
from app.schemas.schemas import ValidationIssue, ValidationResultResponse


def _utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _detect_cycle(graph: Dict[str, List[str]]) -> bool:
    visited: Set[str] = set()
    rec_stack: Set[str] = set()

    def dfs(node: str) -> bool:
        visited.add(node)
        rec_stack.add(node)
        for neighbor in graph.get(node, []):
            if neighbor not in visited:
                if dfs(neighbor):
                    return True
            elif neighbor in rec_stack:
                return True
        rec_stack.remove(node)
        return False

    for node in graph:
        if node not in visited:
            if dfs(node):
                return True
    return False


def validate_event_plan(
    event: Event,
    tasks: List[Task],
    schedules: List[Schedule],
    budgets: List[Budget],
    checklist_items: List[ChecklistItem],
) -> ValidationResultResponse:
    issues: List[ValidationIssue] = []

    # 1. Event date validity
    ev_start = _utc(event.event_date)
    ev_end = _utc(event.end_date)
    if ev_start and ev_end and ev_end < ev_start:
        issues.append(
            ValidationIssue(
                code="INVALID_EVENT_DATES",
                severity="Critical",
                component="event",
                message="Event end date cannot be earlier than event start date.",
            )
        )

    # 2. Budget arithmetic & totals
    total_budget = float(event.budget or 0)
    total_estimated = sum(float(b.estimated_amount or 0) for b in budgets)
    total_actual = sum(float(b.actual_amount or 0) for b in budgets)
    contingency_total = sum(
        float(b.estimated_amount or 0)
        for b in budgets
        if b.is_contingency or "contingency" in (b.category or "").lower()
    )

    if total_budget > 0 and total_estimated > total_budget:
        issues.append(
            ValidationIssue(
                code="BUDGET_OVERSPEND",
                severity="Critical",
                component="budget",
                message=f"Estimated budget ({total_estimated:.2f} {event.currency}) exceeds available budget ({total_budget:.2f} {event.currency}).",
            )
        )

    if total_budget > 0 and budgets and contingency_total <= 0:
        issues.append(
            ValidationIssue(
                code="MISSING_CONTINGENCY",
                severity="Medium",
                component="budget",
                message="No contingency allocation found in budget items.",
            )
        )

    for b in budgets:
        if float(b.estimated_amount or 0) < 0 or float(b.actual_amount or 0) < 0:
            issues.append(
                ValidationIssue(
                    code="NEGATIVE_BUDGET_AMOUNT",
                    severity="Critical",
                    component="budget",
                    message=f"Budget item '{b.item_name}' has a negative amount.",
                )
            )

    # 3. Schedule start/end times and overlaps
    sorted_sched = sorted(schedules, key=lambda s: _utc(s.start_time) or datetime.min.replace(tzinfo=timezone.utc))
    for idx, s in enumerate(sorted_sched):
        s_start = _utc(s.start_time)
        s_end = _utc(s.end_time)
        if s_start and s_end and s_end <= s_start:
            issues.append(
                ValidationIssue(
                    code="INVALID_SCHEDULE_WINDOW",
                    severity="Critical",
                    component="schedule",
                    message=f"Schedule entry '{s.title}' has end_time <= start_time.",
                )
            )
        if idx > 0:
            prev = sorted_sched[idx - 1]
            p_end = _utc(prev.end_time)
            if s_start and p_end and s_start < p_end:
                issues.append(
                    ValidationIssue(
                        code="SCHEDULE_OVERLAP",
                        severity="High",
                        component="schedule",
                        message=f"Schedule overlap between '{prev.title}' and '{s.title}'.",
                    )
                )

    # 4. Tasks: duplicates, deadlines, dependency cycles
    seen_titles: Set[str] = set()
    task_titles: Set[str] = set()
    dep_graph: Dict[str, List[str]] = {}
    for t in tasks:
        norm = (t.title or "").strip().lower()
        if norm in seen_titles:
            issues.append(
                ValidationIssue(
                    code="DUPLICATE_TASK",
                    severity="Medium",
                    component="tasks",
                    message=f"Duplicate task title detected: '{t.title}'.",
                )
            )
        seen_titles.add(norm)
        task_titles.add(t.title)
        dep_graph[t.title] = list(t.dependencies or [])

        if event.event_date and not t.due_date:
            issues.append(
                ValidationIssue(
                    code="MISSING_TASK_DEADLINE",
                    severity="Medium",
                    component="tasks",
                    message=f"Task '{t.title}' is missing a due date.",
                )
            )

    if _detect_cycle(dep_graph):
        issues.append(
            ValidationIssue(
                code="CIRCULAR_TASK_DEPENDENCY",
                severity="Critical",
                component="tasks",
                message="Circular dependency detected among event tasks.",
            )
        )

    # 5. Checklist completeness
    for item in checklist_items:
        if not item.assigned_to:
            issues.append(
                ValidationIssue(
                    code="UNASSIGNED_CHECKLIST_ITEM",
                    severity="Low",
                    component="checklist",
                    message=f"Checklist item '{item.title}' has no assigned owner.",
                )
            )

    has_critical = any(i.severity == "Critical" for i in issues)
    budget_summary: Dict[str, Any] = {
        "total_budget": total_budget,
        "total_estimated": round(total_estimated, 2),
        "total_actual": round(total_actual, 2),
        "remaining_estimated": round(total_budget - total_estimated, 2),
        "remaining_actual": round(total_budget - total_actual, 2),
        "contingency_total": round(contingency_total, 2),
        "overspending": total_budget > 0 and total_estimated > total_budget,
    }

    return ValidationResultResponse(
        valid=not has_critical,
        issues=issues,
        budget_summary=budget_summary,
    )
