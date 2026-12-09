# Agent Trio — REST API Reference

Base URL: `/api/v1`

## Authentication
- `POST /auth/register` — Register a user, returns JWT bearer token.
- `POST /auth/login` — Authenticate user, returns JWT bearer token.
- `POST /auth/logout` — Logout acknowledgement.
- `GET /auth/me` — Current user profile & notification preferences.
- `PATCH /auth/me` — Update profile name or notification preferences.
- `GET /auth/integrations` — Reports real configuration status of PostgreSQL, OpenAI, n8n, and SMTP.

## Events & Dashboard
- `GET /events/dashboard/summary` — Portfolio counts, budget overview, status breakdown, recent executions.
- `GET /events` — List owned events (supports `search`, `category`, `status`).
- `POST /events` — Create event (draft or pending_generation).
- `GET /events/{event_id}` — Get event details (owner-verified).
- `PATCH /events/{event_id}` — Update event details.
- `DELETE /events/{event_id}` — Delete event and cascade child records.

## Planning Modules (Owner-Verified)
- `GET / POST / PATCH / DELETE` on:
  - `/events/{event_id}/tasks`
  - `/events/{event_id}/schedules`
  - `/events/{event_id}/budgets`
  - `/events/{event_id}/checklist`

## Validation, Versioning, Approval & Export
- `POST /events/{event_id}/validate` — Run deterministic backend validation and create a plan version snapshot.
- `POST /events/{event_id}/approve` — Approve final plan (blocked with `422` if critical validation issues exist).
- `GET /events/{event_id}/versions` — List plan version snapshots.
- `GET /events/{event_id}/export/pdf` — Download formatted PDF report.

## Agent Execution & n8n Webhooks
- `POST /events/{event_id}/generate` — Returns `202 Accepted` with `execution_id` immediately.
- `POST /events/{event_id}/modify` — Request AI modifications (`WF-07`).
- `GET /events/{event_id}/executions` — List executions with logs, audit reports, and errors.
- `GET /executions/{execution_id}` — Get execution status.
- `GET /executions/{execution_id}/stream` — Server-Sent Events (SSE) stream for live updates.
- `POST /webhooks/n8n/status` — Authenticated n8n status & log callback (`X-Webhook-Secret`).
- `POST /webhooks/n8n/agent-run/{agent_name}` — Authenticated n8n agent runner endpoint.
- `POST /webhooks/n8n/finalize` — Authenticated n8n finalization callback (`WF-06`).
- `POST /webhooks/n8n/error` — Authenticated n8n error callback (`WF-08`).

## AI Assistant
- `POST /assistant/query` — Context-aware Q&A for a specific owned event.
