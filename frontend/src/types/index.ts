export interface NotificationPreferences {
  plan_completed: boolean;
  needs_attention: boolean;
  ready_for_approval: boolean;
  execution_failures: boolean;
  event_updates: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  notification_preferences: NotificationPreferences;
  created_at: string;
}

export interface EventItem {
  id: string;
  user_id: string;
  event_name: string;
  event_category: string;
  custom_event_type?: string | null;
  description: string;
  event_date?: string | null;
  end_date?: string | null;
  duration?: string | null;
  venue?: string | null;
  location?: string | null;
  format: 'online' | 'offline' | 'hybrid';
  budget: number;
  currency: string;
  budget_flexibility: 'strict' | 'moderate' | 'flexible';
  attendee_count: number;
  preferences: Record<string, any>;
  status: string;
  ai_validation_status: string;
  user_approval_status: string;
  approved_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskItem {
  id: string;
  event_id: string;
  title: string;
  description?: string | null;
  phase?: string | null;
  priority: 'critical' | 'high' | 'medium' | 'low';
  due_date?: string | null;
  assigned_to?: string | null;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  dependencies: string[];
  created_at: string;
  updated_at: string;
}

export interface ScheduleItem {
  id: string;
  event_id: string;
  task_id?: string | null;
  title: string;
  start_time: string;
  end_time: string;
  duration: number;
  is_milestone: boolean;
  conflict_note?: string | null;
  status: 'scheduled' | 'in_progress' | 'completed' | 'delayed';
}

export interface BudgetItem {
  id: string;
  event_id: string;
  category: string;
  item_name: string;
  estimated_amount: number;
  actual_amount: number;
  is_contingency: boolean;
  notes?: string | null;
}

export interface ChecklistItem {
  id: string;
  event_id: string;
  task_id?: string | null;
  title: string;
  description?: string | null;
  due_date?: string | null;
  priority: 'critical' | 'high' | 'medium' | 'low';
  assigned_to?: string | null;
  dependencies: string[];
  status: 'pending' | 'in_progress' | 'completed';
}

export interface AgentLog {
  id: string;
  execution_id: string;
  agent_name: string;
  activity: string;
  status: string;
  output_summary?: Record<string, any> | null;
  started_at: string;
  completed_at?: string | null;
}

export interface AuditReport {
  id: string;
  execution_id: string;
  finding_id: string;
  round_number: number;
  category: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  affected_component: string;
  finding: string;
  suggested_correction: string;
  correction_status: string;
  created_at: string;
}

export interface WorkflowError {
  id: string;
  execution_id: string;
  workflow_name: string;
  error_message: string;
  error_details?: Record<string, any> | null;
  retry_count: number;
  created_at: string;
}

export interface EventExecution {
  id: string;
  event_id: string;
  execution_status: string;
  current_agent?: string | null;
  current_activity?: string | null;
  progress: number;
  correction_round: number;
  orchestration_mode: string;
  mastermind_output?: Record<string, any> | null;
  workhorse_output?: Record<string, any> | null;
  started_at: string;
  completed_at?: string | null;
  agent_logs: AgentLog[];
  audit_reports: AuditReport[];
  workflow_errors: WorkflowError[];
}

export interface PlanVersion {
  id: string;
  event_id: string;
  version_number: number;
  plan_data: Record<string, any>;
  change_summary?: string | null;
  created_at: string;
}

export interface ValidationIssue {
  code: string;
  severity: string;
  component: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  budget_summary: {
    total_budget: number;
    total_estimated: number;
    total_actual: number;
    remaining_estimated: number;
    remaining_actual: number;
    contingency_total: number;
    overspending: boolean;
  };
}

export interface IntegrationStatus {
  openai_configured: boolean;
  n8n_configured: boolean;
  smtp_configured: boolean;
  database_connected: boolean;
  models: Record<string, string>;
}
