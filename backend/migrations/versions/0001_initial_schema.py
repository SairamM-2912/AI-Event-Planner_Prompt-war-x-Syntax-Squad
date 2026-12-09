"""Initial schema for Agent Trio

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-09
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _jsonb() -> sa.JSON:
    return sa.JSON().with_variant(postgresql.JSONB(), "postgresql")


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("notification_preferences", _jsonb(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "events",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("event_name", sa.String(200), nullable=False),
        sa.Column("event_category", sa.String(60), nullable=False),
        sa.Column("custom_event_type", sa.String(120), nullable=True),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("event_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("end_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("duration", sa.String(80), nullable=True),
        sa.Column("venue", sa.String(200), nullable=True),
        sa.Column("location", sa.String(200), nullable=True),
        sa.Column("format", sa.String(30), nullable=False, server_default="offline"),
        sa.Column("budget", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("currency", sa.String(10), nullable=False, server_default="USD"),
        sa.Column("budget_flexibility", sa.String(40), nullable=False, server_default="moderate"),
        sa.Column("attendee_count", sa.Integer(), nullable=False, server_default="50"),
        sa.Column("preferences", _jsonb(), nullable=False),
        sa.Column("status", sa.String(40), nullable=False, server_default="draft"),
        sa.Column("ai_validation_status", sa.String(40), nullable=False, server_default="pending"),
        sa.Column("user_approval_status", sa.String(40), nullable=False, server_default="unapproved"),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_events_user_id", "events", ["user_id"])
    op.create_index("ix_events_event_category", "events", ["event_category"])
    op.create_index("ix_events_status", "events", ["status"])
    op.create_index("ix_events_user_status", "events", ["user_id", "status"])

    op.create_table(
        "event_executions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("event_id", sa.String(36), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("execution_status", sa.String(40), nullable=False, server_default="pending"),
        sa.Column("current_agent", sa.String(60), nullable=True),
        sa.Column("current_activity", sa.String(300), nullable=True),
        sa.Column("progress", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("correction_round", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("orchestration_mode", sa.String(30), nullable=False, server_default="n8n"),
        sa.Column("mastermind_output", _jsonb(), nullable=True),
        sa.Column("workhorse_output", _jsonb(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_event_executions_event_id", "event_executions", ["event_id"])
    op.create_index("ix_event_executions_execution_status", "event_executions", ["execution_status"])

    op.create_table(
        "agent_logs",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("execution_id", sa.String(36), sa.ForeignKey("event_executions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("agent_name", sa.String(80), nullable=False),
        sa.Column("activity", sa.String(300), nullable=False),
        sa.Column("status", sa.String(40), nullable=False),
        sa.Column("output_summary", _jsonb(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_agent_logs_execution_id", "agent_logs", ["execution_id"])
    op.create_index("ix_agent_logs_agent_name", "agent_logs", ["agent_name"])

    op.create_table(
        "tasks",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("event_id", sa.String(36), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(220), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("phase", sa.String(120), nullable=True),
        sa.Column("priority", sa.String(20), nullable=False, server_default="medium"),
        sa.Column("due_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("assigned_to", sa.String(120), nullable=True),
        sa.Column("status", sa.String(30), nullable=False, server_default="pending"),
        sa.Column("dependencies", _jsonb(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_tasks_event_id", "tasks", ["event_id"])
    op.create_index("ix_tasks_event_status", "tasks", ["event_id", "status"])

    op.create_table(
        "schedules",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("event_id", sa.String(36), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("task_id", sa.String(36), sa.ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True),
        sa.Column("title", sa.String(220), nullable=False),
        sa.Column("start_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("duration", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("is_milestone", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("conflict_note", sa.Text(), nullable=True),
        sa.Column("status", sa.String(30), nullable=False, server_default="scheduled"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_schedules_event_id", "schedules", ["event_id"])
    op.create_index("ix_schedules_task_id", "schedules", ["task_id"])

    op.create_table(
        "budgets",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("event_id", sa.String(36), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("category", sa.String(100), nullable=False),
        sa.Column("item_name", sa.String(200), nullable=False),
        sa.Column("estimated_amount", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("actual_amount", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("is_contingency", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_budgets_event_id", "budgets", ["event_id"])
    op.create_index("ix_budgets_category", "budgets", ["category"])

    op.create_table(
        "checklist_items",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("event_id", sa.String(36), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("task_id", sa.String(36), sa.ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True),
        sa.Column("parent_id", sa.String(36), nullable=True),
        sa.Column("title", sa.String(220), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("due_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("priority", sa.String(20), nullable=False, server_default="medium"),
        sa.Column("assigned_to", sa.String(120), nullable=True),
        sa.Column("dependencies", _jsonb(), nullable=False),
        sa.Column("status", sa.String(30), nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_checklist_items_event_id", "checklist_items", ["event_id"])
    op.create_index("ix_checklist_items_task_id", "checklist_items", ["task_id"])
    op.create_index("ix_checklist_event_status", "checklist_items", ["event_id", "status"])

    op.create_table(
        "audit_reports",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("execution_id", sa.String(36), sa.ForeignKey("event_executions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("finding_id", sa.String(60), nullable=False),
        sa.Column("round_number", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("category", sa.String(60), nullable=False),
        sa.Column("severity", sa.String(20), nullable=False),
        sa.Column("affected_component", sa.String(80), nullable=False),
        sa.Column("finding", sa.Text(), nullable=False),
        sa.Column("suggested_correction", sa.Text(), nullable=False),
        sa.Column("correction_status", sa.String(40), nullable=False, server_default="open"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_audit_reports_execution_id", "audit_reports", ["execution_id"])

    op.create_table(
        "plan_versions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("event_id", sa.String(36), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("plan_data", _jsonb(), nullable=False),
        sa.Column("change_summary", sa.String(300), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_by", sa.String(36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.UniqueConstraint("event_id", "version_number", name="uq_event_plan_version"),
    )
    op.create_index("ix_plan_versions_event_id", "plan_versions", ["event_id"])

    op.create_table(
        "workflow_errors",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("execution_id", sa.String(36), sa.ForeignKey("event_executions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("workflow_name", sa.String(120), nullable=False),
        sa.Column("error_message", sa.Text(), nullable=False),
        sa.Column("error_details", _jsonb(), nullable=True),
        sa.Column("retry_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_workflow_errors_execution_id", "workflow_errors", ["execution_id"])


def downgrade() -> None:
    op.drop_table("workflow_errors")
    op.drop_table("plan_versions")
    op.drop_table("audit_reports")
    op.drop_table("checklist_items")
    op.drop_table("budgets")
    op.drop_table("schedules")
    op.drop_table("tasks")
    op.drop_table("agent_logs")
    op.drop_table("event_executions")
    op.drop_table("events")
    op.drop_table("users")
