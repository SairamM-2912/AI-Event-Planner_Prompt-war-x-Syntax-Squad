# Agent Trio — AI-Powered Universal Event Planning & Management Platform

Agent Trio transforms event requirements into a structured, audited, and deterministically validated event plan using three cooperating AI agents (**Mastermind**, **Workhorse**, and **Devil's Advocate**) orchestrated via **n8n** and **OpenAI**, with **FastAPI**, **PostgreSQL**, and **React + TypeScript + Tailwind CSS**.

# Agent Trio
### AI-Powered Intelligent Event Planning Platform

**Plan Smarter. Execute Better. Make Every Event Count.**

## Overview

Agent Trio is an AI-powered event planning and management platform designed to simplify and automate the entire event planning process through intelligent multi-agent collaboration.

Whether it is a college fest, hackathon, wedding, corporate event, conference, or personal celebration, Agent Trio transforms event requirements into structured, actionable, and well-organized plans.

Unlike traditional event management platforms that rely on manual planning or a single AI assistant, Agent Trio uses three specialized AI agents that collaborate to plan, execute, evaluate, and optimize event requirements.

The platform aims to make event planning more efficient, organized, reliable, and intelligent.

## The Three AI Agents

### 1. Mastermind — Strategic Planning Agent
The Mastermind acts as the brain of Agent Trio. It understands the event requirements and develops a comprehensive strategic plan.

- Analyzes event objectives and requirements.
- Breaks events into phases and manageable tasks.
- Defines priorities, dependencies, and responsibilities.
- Identifies required resources and potential risks.
- Establishes the overall planning structure.

### 2. Workhorse — Execution Planning Agent
The Workhorse transforms the strategic plan into practical execution components.

- **Smart Scheduler:** Creates structured timelines, activity schedules, and deadlines.
- **Budget Planner:** Estimates expenses, categorizes costs, and manages budget allocations.
- **Task Manager:** Generates actionable checklists, organizes priorities, and tracks responsibilities.

### 3. Devil's Advocate — Independent Audit Agent
The Devil's Advocate independently evaluates the generated plan to identify weaknesses, inconsistencies, and potential problems.

- Reviews schedules and identifies conflicts.
- Evaluates budget calculations and allocations.
- Detects missing tasks and dependencies.
- Identifies potential risks and planning gaps.
- Classifies findings by severity.
- Recommends corrective actions.

## Intelligent Correction & Validation

Agent Trio goes beyond simply generating event plans. It introduces an intelligent correction mechanism that addresses issues identified during independent auditing.

The Correction Controller analyzes audit findings, identifies affected components, and coordinates targeted improvements through the appropriate AI agents.

Updated plans are re-evaluated to ensure that identified issues have been addressed.

The correction process is limited to a maximum of three rounds to prevent endless execution cycles. If critical issues remain unresolved, the system flags the plan for further attention rather than treating it as successfully validated.

## Key Features

- **AI-Powered Event Planning:** Converts event requirements into structured planning strategies.
- **Multi-Agent Collaboration:** Three specialized AI agents work together to generate and evaluate plans.
- **Intelligent Scheduling:** Creates organized event timelines with deadlines and dependencies.
- **Smart Budget Management:** Generates estimated budgets and expense allocations.
- **Automated Task Management:** Produces structured checklists and task priorities.
- **Independent Plan Auditing:** Identifies scheduling conflicts, budget issues, and planning gaps.
- **Intelligent Corrections:** Automatically improves identified weaknesses through controlled correction cycles.
- **Execution Transparency:** Provides visibility into agent activities, workflow statuses, audit findings, and correction history.
- **Event Modification:** Supports changes to existing event plans while maintaining planning history.
- **User Approval:** Allows users to review, modify, and approve plans before considering them finalized.
- **PDF Export:** Enables users to export generated event plans.
- **Event Management Dashboard:** Provides a centralized interface for managing and monitoring events.

## Workflow Automation

Agent Trio uses **n8n** as its central workflow orchestration engine, coordinating eight specialized workflows responsible for event initialization, strategic planning, execution planning, independent auditing, corrections, finalization, event modifications, and error handling.

This modular workflow architecture enables structured communication between AI agents and supports controlled, traceable execution.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite, TypeScript |
| UI & Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| AI Integration | OpenAI API |
| Workflow Orchestration | n8n |
| Data Visualization | Recharts |
| Version Control | Git & GitHub |

## Project Vision

Agent Trio aims to redefine how events are planned and managed by bringing strategic intelligence, automated execution planning, independent evaluation, and continuous improvement into a single platform.

By combining multiple specialized AI agents with workflow automation, Agent Trio aims to reduce manual effort, improve planning accuracy, and help users organize successful events with greater confidence.

**One Platform. Three Intelligent Agents. Smarter Event Management.**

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
