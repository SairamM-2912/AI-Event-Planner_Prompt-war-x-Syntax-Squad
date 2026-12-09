# Agent Trio — AI-Powered Universal Event Planning & Management Platform

Agent Trio transforms event requirements into a structured, audited, and deterministically validated event plan using three cooperating AI agents (**Mastermind**, **Workhorse**, and **Devil's Advocate**) orchestrated via **n8n** and **OpenAI**, with **FastAPI**, **PostgreSQL**, and **React + TypeScript + Tailwind CSS**.

## Project Structure

```
agent-trio/
├── backend/
│   ├── alembic.ini
│   ├── requirements.txt
│   ├── migrations/
│   │   ├── env.py
│   │   ├── script.py.mako
│   │   └── versions/0001_initial_schema.py
│   ├── app/
│   │   ├── main.py
│   │   ├── core/          # config, security, rate limiting
│   │   ├── database/      # SQLAlchemy engine & session
│   │   ├── models/        # 11 PostgreSQL relational tables
│   │   ├── schemas/       # Pydantic v2 validation schemas
│   │   ├── agents/        # OpenAI agents, prompts, correction controller
│   │   ├── validators/    # Deterministic backend validation
│   │   ├── services/      # Email (SMTP), PDF (ReportLab), plan versioning
│   │   └── api/           # Auth, events, executions, webhooks, assistant
│   └── tests/             # Pytest integration suite
├── frontend/
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── components/    # Reusable UI components & status badges
│       ├── contexts/      # Auth & active event state
│       ├── layouts/       # SaaS sidebar & top navigation layout
│       ├── pages/         # Overview, Wizard, My Events, Command Center, Scheduler, Budget, Checklist, Risk, Assistant, Settings
│       ├── services/      # Typed REST API client
│       └── types/         # TypeScript interfaces
├── n8n/
│   ├── README.md
│   └── workflows/         # Importable WF-01 through WF-08 JSON exports
├── docs/
│   ├── architecture.md
│   ├── setup.md
│   ├── api.md
│   └── workflows.md
└── .env.example
```

## Quick Start

See [docs/setup.md](docs/setup.md) for local setup, [docs/api.md](docs/api.md) for API endpoints, and [n8n/README.md](n8n/README.md) for n8n workflow import instructions.
