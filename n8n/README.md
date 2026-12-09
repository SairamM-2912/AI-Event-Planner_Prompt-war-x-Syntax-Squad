# Agent Trio — n8n Workflow Orchestration

This directory contains all 8 importable n8n workflow JSON files (`n8n/workflows/WF-01-*.json` through `WF-08-*.json`).

## Workflows

1. **WF-01: Event Initialization** (`WF-01-event-initialization.json`) — Authenticated webhook entry point (`POST /webhook/agent-trio/init`), validates secret & payload, returns `202` with `execution_id`, triggers WF-02.
2. **WF-02: Mastermind Workflow** (`WF-02-mastermind.json`) — Calls FastAPI Mastermind agent endpoint, validates structured JSON, triggers WF-03.
3. **WF-03: Workhorse Workflow** (`WF-03-workhorse.json`) — Runs Scheduler, Budget, and Checklist modules in parallel, combines outputs, triggers WF-04.
4. **WF-04: Devil's Advocate Workflow** (`WF-04-devils-advocate.json`) — Audits all outputs, packages structured findings, triggers WF-05.
5. **WF-05: Correction Controller** (`WF-05-correction-controller.json`) — Evaluates Critical/High findings, enforces max 3 rounds, regenerates affected components and re-triggers WF-04, or routes to WF-06.
6. **WF-06: Finalization & Delivery** (`WF-06-finalization-delivery.json`) — Sends final plan & audit findings to FastAPI `/api/v1/webhooks/n8n/finalize` for deterministic validation, DB persistence, versioning, and email notification.
7. **WF-07: Event Modification** (`WF-07-event-modification.json`) — Authenticated webhook (`POST /webhook/agent-trio/modify`) for user-requested plan modifications.
8. **WF-08: Error Handler** (`WF-08-error-handler.json`) — Global error workflow reporting failures to `/api/v1/webhooks/n8n/error`.

## Required n8n Environment Variables & Variables

Set these in your n8n instance:
- `N8N_WEBHOOK_SECRET`: Must match `N8N_WEBHOOK_SECRET` in the FastAPI `.env`.
- `BACKEND_PUBLIC_URL`: Publicly reachable base URL of the FastAPI backend (e.g. `https://api.yourdomain.com`).
- n8n Variables (`$vars`):
  - `WF02_MASTERMIND_ID`
  - `WF03_WORKHORSE_ID`
  - `WF04_DEVILS_ADVOCATE_ID`
  - `WF05_CORRECTION_ID`
  - `WF06_FINALIZE_ID`

## Setup Steps

1. Import all 8 JSON files into n8n (`Workflows -> Import from File`).
2. Assign the imported workflow IDs to the `$vars` listed above.
3. Set `WF-08: Error Handler` as the Error Workflow on WF-01 through WF-07.
4. Activate WF-01 and WF-07, copy their production webhook URLs into FastAPI `.env` (`N8N_WEBHOOK_INIT_URL`, `N8N_WEBHOOK_MODIFY_URL`).
