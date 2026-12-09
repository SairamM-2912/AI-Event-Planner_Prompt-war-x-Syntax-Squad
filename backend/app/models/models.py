from datetime import datetime, timezone
import uuid
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship

from app.database.session import Base

JSONB_TYPE = JSON().with_variant(JSONB(), "postgresql")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def gen_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    name = Column(String(120), nullable=False)
    email = Column(String(255), nullable=False, unique=True, index=True)
    password_hash = Column(String(255), nullable=False)
    notification_preferences = Column(
        JSONB_TYPE,
        nullable=False,
        default=lambda: {
            "plan_completed": True,
            "needs_attention": True,
            "ready_for_approval": True,
            "execution_failures": True,
            "event_updates": True,
        },
    )
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    events = relationship("Event", back_populates="owner", cascade="all, delete-orphan")


class Event(Base):
    __tablename__ = "events"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    event_name = Column(String(200), nullable=False)
    event_category = Column(String(60), nullable=False, index=True)
    custom_event_type = Column(String(120), nullable=True)
    description = Column(Text, nullable=False)
    event_date = Column(DateTime(timezone=True), nullable=True)
    end_date = Column(DateTime(timezone=True), nullable=True)
    duration = Column(String(80), nullable=True)
    venue = Column(String(200), nullable=True)
    location = Column(String(200), nullable=True)
    format = Column(String(30), nullable=False, default="offline")
    budget = Column(Numeric(14, 2), nullable=False, default=0)
    currency = Column(String(10), nullable=False, default="USD")
    budget_flexibility = Column(String(40), nullable=False, default="moderate")
    attendee_count = Column(Integer, nullable=False, default=50)
    preferences = Column(JSONB_TYPE, nullable=False, default=dict)

    # Separate lifecycle, AI validation, and user approval statuses
    status = Column(String(40), nullable=False, default="draft", index=True)
    ai_validation_status = Column(String(40), nullable=False, default="pending")
    user_approval_status = Column(String(40), nullable=False, default="unapproved")
    approved_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    owner = relationship("User", back_populates="events")
    executions = relationship("EventExecution", back_populates="event", cascade="all, delete-orphan", order_by="EventExecution.started_at.desc()")
    tasks = relationship("Task", back_populates="event", cascade="all, delete-orphan")
    schedules = relationship("Schedule", back_populates="event", cascade="all, delete-orphan")
    budgets = relationship("Budget", back_populates="event", cascade="all, delete-orphan")
    checklist_items = relationship("ChecklistItem", back_populates="event", cascade="all, delete-orphan")
    plan_versions = relationship("PlanVersion", back_populates="event", cascade="all, delete-orphan", order_by="PlanVersion.version_number.desc()")


class EventExecution(Base):
    __tablename__ = "event_executions"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    event_id = Column(String(36), ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    execution_status = Column(String(40), nullable=False, default="pending", index=True)
    current_agent = Column(String(60), nullable=True)
    current_activity = Column(String(300), nullable=True)
    progress = Column(Integer, nullable=False, default=0)
    correction_round = Column(Integer, nullable=False, default=0)
    orchestration_mode = Column(String(30), nullable=False, default="n8n")
    mastermind_output = Column(JSONB_TYPE, nullable=True)
    workhorse_output = Column(JSONB_TYPE, nullable=True)
    started_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    event = relationship("Event", back_populates="executions")
    agent_logs = relationship("AgentLog", back_populates="execution", cascade="all, delete-orphan", order_by="AgentLog.started_at.asc()")
    audit_reports = relationship("AuditReport", back_populates="execution", cascade="all, delete-orphan", order_by="AuditReport.created_at.asc()")
    workflow_errors = relationship("WorkflowError", back_populates="execution", cascade="all, delete-orphan", order_by="WorkflowError.created_at.desc()")


class AgentLog(Base):
    __tablename__ = "agent_logs"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    execution_id = Column(String(36), ForeignKey("event_executions.id", ondelete="CASCADE"), nullable=False, index=True)
    agent_name = Column(String(80), nullable=False, index=True)
    activity = Column(String(300), nullable=False)
    status = Column(String(40), nullable=False, default="running")
    output_summary = Column(JSONB_TYPE, nullable=True)
    started_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    execution = relationship("EventExecution", back_populates="agent_logs")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    event_id = Column(String(36), ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(220), nullable=False)
    description = Column(Text, nullable=True)
    phase = Column(String(120), nullable=True)
    priority = Column(String(20), nullable=False, default="medium")
    due_date = Column(DateTime(timezone=True), nullable=True)
    assigned_to = Column(String(120), nullable=True)
    status = Column(String(30), nullable=False, default="pending")
    dependencies = Column(JSONB_TYPE, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    event = relationship("Event", back_populates="tasks")
    schedules = relationship("Schedule", back_populates="task", cascade="all, delete-orphan")
    checklist_items = relationship("ChecklistItem", back_populates="task", cascade="all, delete-orphan")


class Schedule(Base):
    __tablename__ = "schedules"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    event_id = Column(String(36), ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    task_id = Column(String(36), ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True, index=True)
    title = Column(String(220), nullable=False)
    start_time = Column(DateTime(timezone=True), nullable=False)
    end_time = Column(DateTime(timezone=True), nullable=False)
    duration = Column(Integer, nullable=False, default=60)  # minutes
    is_milestone = Column(Boolean, nullable=False, default=False)
    conflict_note = Column(Text, nullable=True)
    status = Column(String(30), nullable=False, default="scheduled")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    event = relationship("Event", back_populates="schedules")
    task = relationship("Task", back_populates="schedules")


class Budget(Base):
    __tablename__ = "budgets"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    event_id = Column(String(36), ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    category = Column(String(100), nullable=False, index=True)
    item_name = Column(String(200), nullable=False)
    estimated_amount = Column(Numeric(14, 2), nullable=False, default=0)
    actual_amount = Column(Numeric(14, 2), nullable=False, default=0)
    is_contingency = Column(Boolean, nullable=False, default=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    event = relationship("Event", back_populates="budgets")


class ChecklistItem(Base):
    __tablename__ = "checklist_items"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    event_id = Column(String(36), ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    task_id = Column(String(36), ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True, index=True)
    parent_id = Column(String(36), nullable=True)
    title = Column(String(220), nullable=False)
    description = Column(Text, nullable=True)
    due_date = Column(DateTime(timezone=True), nullable=True)
    priority = Column(String(20), nullable=False, default="medium")
    assigned_to = Column(String(120), nullable=True)
    dependencies = Column(JSONB_TYPE, nullable=False, default=list)
    status = Column(String(30), nullable=False, default="pending")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    event = relationship("Event", back_populates="checklist_items")
    task = relationship("Task", back_populates="checklist_items")


class AuditReport(Base):
    __tablename__ = "audit_reports"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    execution_id = Column(String(36), ForeignKey("event_executions.id", ondelete="CASCADE"), nullable=False, index=True)
    finding_id = Column(String(60), nullable=False)
    round_number = Column(Integer, nullable=False, default=1)
    category = Column(String(60), nullable=False)  # schedule, budget, checklist, general
    severity = Column(String(20), nullable=False)  # Critical, High, Medium, Low
    affected_component = Column(String(80), nullable=False)
    finding = Column(Text, nullable=False)
    suggested_correction = Column(Text, nullable=False)
    correction_status = Column(String(40), nullable=False, default="open")  # open, resolved, escalated
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    execution = relationship("EventExecution", back_populates="audit_reports")


class PlanVersion(Base):
    __tablename__ = "plan_versions"
    __table_args__ = (
        UniqueConstraint("event_id", "version_number", name="uq_event_plan_version"),
    )

    id = Column(String(36), primary_key=True, default=gen_uuid)
    event_id = Column(String(36), ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    version_number = Column(Integer, nullable=False)
    plan_data = Column(JSONB_TYPE, nullable=False)
    change_summary = Column(String(300), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    event = relationship("Event", back_populates="plan_versions")


class WorkflowError(Base):
    __tablename__ = "workflow_errors"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    execution_id = Column(String(36), ForeignKey("event_executions.id", ondelete="CASCADE"), nullable=False, index=True)
    workflow_name = Column(String(120), nullable=False)
    error_message = Column(Text, nullable=False)
    error_details = Column(JSONB_TYPE, nullable=True)
    retry_count = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    execution = relationship("EventExecution", back_populates="workflow_errors")


Index("ix_events_user_status", Event.user_id, Event.status)
Index("ix_tasks_event_status", Task.event_id, Task.status)
Index("ix_checklist_event_status", ChecklistItem.event_id, ChecklistItem.status)
