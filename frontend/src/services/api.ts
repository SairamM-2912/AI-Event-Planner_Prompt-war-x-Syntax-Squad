const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export function getToken(): string | null {
  return localStorage.getItem('agent_trio_token');
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem('agent_trio_token', token);
  } else {
    localStorage.removeItem('agent_trio_token');
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.status === 204) {
    return undefined as T;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data.detail === 'string'
        ? data.detail
        : data.detail?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export const api = {
  // Auth
  register: (body: { name: string; email: string; password: string }) =>
    request<{ access_token: string; user: any }>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    request<{ access_token: string; user: any }>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  getMe: () => request<any>('/auth/me'),
  updateMe: (body: any) => request<any>('/auth/me', { method: 'PATCH', body: JSON.stringify(body) }),
  getIntegrations: () => request<any>('/auth/integrations'),

  // Dashboard & Events
  getDashboardSummary: () => request<any>('/events/dashboard/summary'),
  listEvents: (params?: { search?: string; category?: string; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.category) q.set('category', params.category);
    if (params?.status) q.set('status', params.status);
    const qs = q.toString();
    return request<any[]>(`/events${qs ? `?${qs}` : ''}`);
  },
  createEvent: (body: any) => request<any>('/events', { method: 'POST', body: JSON.stringify(body) }),
  getEvent: (id: string) => request<any>(`/events/${id}`),
  updateEvent: (id: string, body: any) => request<any>(`/events/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteEvent: (id: string) => request<void>(`/events/${id}`, { method: 'DELETE' }),

  // Generation & Execution
  generatePlan: (eventId: string) => request<any>(`/events/${eventId}/generate`, { method: 'POST' }),
  modifyPlan: (eventId: string, instructions: string) =>
    request<any>(`/events/${eventId}/modify`, { method: 'POST', body: JSON.stringify({ instructions }) }),
  listExecutions: (eventId: string) => request<any[]>(`/events/${eventId}/executions`),
  getExecution: (executionId: string) => request<any>(`/executions/${executionId}`),

  // Tasks
  listTasks: (eventId: string) => request<any[]>(`/events/${eventId}/tasks`),
  createTask: (eventId: string, body: any) => request<any>(`/events/${eventId}/tasks`, { method: 'POST', body: JSON.stringify(body) }),
  updateTask: (eventId: string, taskId: string, body: any) =>
    request<any>(`/events/${eventId}/tasks/${taskId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteTask: (eventId: string, taskId: string) => request<void>(`/events/${eventId}/tasks/${taskId}`, { method: 'DELETE' }),

  // Schedules
  listSchedules: (eventId: string) => request<any[]>(`/events/${eventId}/schedules`),
  createSchedule: (eventId: string, body: any) =>
    request<any>(`/events/${eventId}/schedules`, { method: 'POST', body: JSON.stringify(body) }),
  updateSchedule: (eventId: string, schedId: string, body: any) =>
    request<any>(`/events/${eventId}/schedules/${schedId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteSchedule: (eventId: string, schedId: string) =>
    request<void>(`/events/${eventId}/schedules/${schedId}`, { method: 'DELETE' }),

  // Budgets
  listBudgets: (eventId: string) => request<any[]>(`/events/${eventId}/budgets`),
  createBudget: (eventId: string, body: any) =>
    request<any>(`/events/${eventId}/budgets`, { method: 'POST', body: JSON.stringify(body) }),
  updateBudget: (eventId: string, budgetId: string, body: any) =>
    request<any>(`/events/${eventId}/budgets/${budgetId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteBudget: (eventId: string, budgetId: string) =>
    request<void>(`/events/${eventId}/budgets/${budgetId}`, { method: 'DELETE' }),

  // Checklist
  listChecklist: (eventId: string) => request<any[]>(`/events/${eventId}/checklist`),
  createChecklist: (eventId: string, body: any) =>
    request<any>(`/events/${eventId}/checklist`, { method: 'POST', body: JSON.stringify(body) }),
  updateChecklist: (eventId: string, itemId: string, body: any) =>
    request<any>(`/events/${eventId}/checklist/${itemId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteChecklist: (eventId: string, itemId: string) =>
    request<void>(`/events/${eventId}/checklist/${itemId}`, { method: 'DELETE' }),

  // Validation, Approval, Versions, Export
  validatePlan: (eventId: string) => request<any>(`/events/${eventId}/validate`, { method: 'POST' }),
  approvePlan: (eventId: string) => request<any>(`/events/${eventId}/approve`, { method: 'POST' }),
  listVersions: (eventId: string) => request<any[]>(`/events/${eventId}/versions`),
  downloadPdf: async (eventId: string, eventName: string) => {
    const token = getToken();
    const res = await fetch(`${API_BASE}/events/${eventId}/export/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to export PDF');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agent-trio-${eventName.toLowerCase().replace(/\s+/g, '-')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  },

  // AI Assistant
  queryAssistant: (eventId: string, message: string, history: { role: string; content: string }[]) =>
    request<{ reply: string; model: string }>('/assistant/query', {
      method: 'POST',
      body: JSON.stringify({ event_id: eventId, message, history }),
    }),
};
