from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Auth & User ---
class NotificationPreferences(BaseModel):
    plan_completed: bool = True
    needs_attention: bool = True
    ready_for_approval: bool = True
    execution_failures: bool = True
    event_updates: bool = True


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    notification_preferences: Optional[NotificationPreferences] = None


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    email: EmailStr
    notification_preferences: Dict[str, Any]
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# --- Events ---
class EventBase(BaseModel):
    event_name: str = Field(..., min_length=2, max_length=200)
    event_category: str = Field(..., min_length=2, max_length=60)
    custom_event_type: Optional[str] = Field(None, max_length=120)
    description: str = Field(..., min_length=5)
    event_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    duration: Optional[str] = Field(None, max_length=80)
    venue: Optional[str] = Field(None, max_length=200)
    location: Optional[str] = Field(None, max_length=200)
    format: str = Field(default="offline", pattern="^(online|offline|hybrid)$")
    budget: float = Field(default=0, ge=0)
    currency: str = Field(default="USD", min_length=3, max_length=10)
    budget_flexibility: str = Field(default="moderate", pattern="^(strict|moderate|flexible)$")
    attendee_count: int = Field(default=50, ge=1, le=1000000)
    preferences: Dict[str, Any] = Field(default_factory=dict)


class EventCreate(EventBase):
    status: str = Field(default="draft", pattern="^(draft|pending_generation)$")


class EventUpdate(BaseModel):
    event_name: Optional[str] = Field(None, min_length=2, max_length=200)
    event_category: Optional[str] = Field(None, min_length=2, max_length=60)
    custom_event_type: Optional[str] = Field(None, max_length=120)
    description: Optional[str] = Field(None, min_length=5)
    event_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    duration: Optional[str] = Field(None, max_length=80)
    venue: Optional[str] = Field(None, max_length=200)
    location: Optional[str] = Field(None, max_length=200)
    format: Optional[str] = Field(None, pattern="^(online|offline|hybrid)$")
    budget: Optional[float] = Field(None, ge=0)
    currency: Optional[str] = Field(None, min_length=3, max_length=10)
    budget_flexibility: Optional[str] = Field(None, pattern="^(strict|moderate|flexible)$")
    attendee_count: Optional[int] = Field(None, ge=1, le=1000000)
    preferences: Optional[Dict[str, Any]] = None
    status: Optional[str] = None


class EventResponse(EventBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    status: str
    ai_validation_status: str
    user_approval_status: str
    approved_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


# --- Tasks ---
class TaskCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=220)
    description: Optional[str] = None
    phase: Optional[str] = None
    priority: str = Field(default="medium", pattern="^(critical|high|medium|low)$")
    due_date: Optional[datetime] = None
    assigned_to: Optional[str] = None
    status: str = Field(default="pending", pattern="^(pending|in_progress|completed|blocked)$")
    dependencies: List[str] = Field(default_factory=list)


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=220)
    description: Optional[str] = None
    phase: Optional[str] = None
    priority: Optional[str] = Field(None, pattern="^(critical|high|medium|low)$")
    due_date: Optional[datetime] = None
    assigned_to: Optional[str] = None
    status: Optional[str] = Field(None, pattern="^(pending|in_progress|completed|blocked)$")
    dependencies: Optional[List[str]] = None


class TaskResponse(TaskCreate):
    model_config = ConfigDict(from_attributes=True)

    id: str
    event_id: str
    created_at: datetime
    updated_at: datetime


# --- Schedule ---
class ScheduleCreate(BaseModel):
    task_id: Optional[str] = None
    title: str = Field(..., min_length=2, max_length=220)
    start_time: datetime
    end_time: datetime
    duration: int = Field(default=60, ge=1)
    is_milestone: bool = False
    conflict_note: Optional[str] = None
    status: str = Field(default="scheduled", pattern="^(scheduled|in_progress|completed|delayed)$")


class ScheduleUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=220)
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    duration: Optional[int] = Field(None, ge=1)
    is_milestone: Optional[bool] = None
    conflict_note: Optional[str] = None
    status: Optional[str] = Field(None, pattern="^(scheduled|in_progress|completed|delayed)$")


class ScheduleResponse(ScheduleCreate):
    model_config = ConfigDict(from_attributes=True)

    id: str
    event_id: str
    created_at: datetime
    updated_at: datetime


# --- Budget ---
class BudgetCreate(BaseModel):
    category: str = Field(..., min_length=2, max_length=100)
    item_name: str = Field(..., min_length=2, max_length=200)
    estimated_amount: float = Field(..., ge=0)
    actual_amount: float = Field(default=0, ge=0)
    is_contingency: bool = False
    notes: Optional[str] = None


class BudgetUpdate(BaseModel):
    category: Optional[str] = Field(None, min_length=2, max_length=100)
    item_name: Optional[str] = Field(None, min_length=2, max_length=200)
    estimated_amount: Optional[float] = Field(None, ge=0)
    actual_amount: Optional[float] = Field(None, ge=0)
    is_contingency: Optional[bool] = None
    notes: Optional[str] = None


class BudgetResponse(BudgetCreate):
    model_config = ConfigDict(from_attributes=True)

    id: str
    event_id: str
    created_at: datetime
    updated_at: datetime


# --- Checklist ---
class ChecklistCreate(BaseModel):
    task_id: Optional[str] = None
    parent_id: Optional[str] = None
    title: str = Field(..., min_length=2, max_length=220)
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    priority: str = Field(default="medium", pattern="^(critical|high|medium|low)$")
    assigned_to: Optional[str] = None
    dependencies: List[str] = Field(default_factory=list)
    status: str = Field(default="pending", pattern="^(pending|in_progress|completed)$")


class ChecklistUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=220)
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    priority: Optional[str] = Field(None, pattern="^(critical|high|medium|low)$")
    assigned_to: Optional[str] = None
    dependencies: Optional[List[str]] = None
    status: Optional[str] = Field(None, pattern="^(pending|in_progress|completed)$")


class ChecklistResponse(ChecklistCreate):
    model_config = ConfigDict(from_attributes=True)

    id: str
    event_id: str
    created_at: datetime
    updated_at: datetime


# --- Executions, Logs, Audits, Versions ---
class AgentLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    execution_id: str
    agent_name: str
    activity: str
    status: str
    output_summary: Optional[Dict[str, Any]] = None
    started_at: datetime
    completed_at: Optional[datetime] = None


class AuditReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    execution_id: str
    finding_id: str
    round_number: int
    category: str
    severity: str
    affected_component: str
    finding: str
    suggested_correction: str
    correction_status: str
    created_at: datetime


class WorkflowErrorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    execution_id: str
    workflow_name: str
    error_message: str
    error_details: Optional[Dict[str, Any]] = None
    retry_count: int
    created_at: datetime


class ExecutionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    event_id: str
    execution_status: str
    current_agent: Optional[str] = None
    current_activity: Optional[str] = None
    progress: int
    correction_round: int
    orchestration_mode: str
    mastermind_output: Optional[Dict[str, Any]] = None
    workhorse_output: Optional[Dict[str, Any]] = None
    started_at: datetime
    completed_at: Optional[datetime] = None
    agent_logs: List[AgentLogResponse] = Field(default_factory=list)
    audit_reports: List[AuditReportResponse] = Field(default_factory=list)
    workflow_errors: List[WorkflowErrorResponse] = Field(default_factory=list)


class PlanVersionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    event_id: str
    version_number: int
    plan_data: Dict[str, Any]
    change_summary: Optional[str] = None
    created_at: datetime
    updated_by: Optional[str] = None


class ValidationIssue(BaseModel):
    code: str
    severity: str
    component: str
    message: str


class ValidationResultResponse(BaseModel):
    valid: bool
    issues: List[ValidationIssue] = Field(default_factory=list)
    budget_summary: Dict[str, Any] = Field(default_factory=dict)


class ModifyPlanRequest(BaseModel):
    instructions: str = Field(..., min_length=5, max_length=2000)


class AssistantQueryRequest(BaseModel):
    event_id: str
    message: str = Field(..., min_length=2, max_length=2000)
    history: List[Dict[str, str]] = Field(default_factory=list)


class AssistantQueryResponse(BaseModel):
    reply: str
    model: str


class IntegrationStatusResponse(BaseModel):
    openai_configured: bool
    n8n_configured: bool
    smtp_configured: bool
    database_connected: bool
    models: Dict[str, str]
