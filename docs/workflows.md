# Agent Trio — n8n Workflow Reference

Importable JSON files are located in `n8n/workflows/`:

1. `WF-01-event-initialization.json` — Webhook `POST /webhook/agent-trio/init`
2. `WF-02-mastermind.json` — Strategic event planning via OpenAI
3. `WF-03-workhorse.json` — Parallel Scheduler, Budget, and Checklist generation
4. `WF-04-devils-advocate.json` — Independent quality audit
5. `WF-05-correction-controller.json` — Targeted regeneration loop (max 3 rounds)
6. `WF-06-finalization-delivery.json` — Backend persistence, deterministic validation, versioning, and email delivery
7. `WF-07-event-modification.json` — Webhook `POST /webhook/agent-trio/modify`
8. `WF-08-error-handler.json` — Error trigger reporting failures to `/api/v1/webhooks/n8n/error`

See `n8n/README.md` for required `$vars` and environment variables.
