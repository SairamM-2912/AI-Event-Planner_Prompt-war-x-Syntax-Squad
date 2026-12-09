# Agent Trio — System Architecture

## Overview

Agent Trio is a full-stack AI event planning and operations platform built with:

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend:** Python, FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2, ReportLab
- **Database:** PostgreSQL (with `JSONB` columns for structured agent outputs, preferences, dependencies, and plan version snapshots)
- **AI Engine:** OpenAI Chat Completions API (`response_format={"type": "json_object"}`) with per-agent configurable models
- **Workflow Orchestration:** n8n (8 modular workflows `WF-01` through `WF-08`) communicating with FastAPI via secret-authenticated webhooks and callbacks

## Agent Trio Pipeline

1. **Mastermind (Strategic Planner):** Analyzes event scale, category, budget, format, and preferences; produces phases, tasks, dependencies, resources, and initial risk observations.
2. **Workhorse (Operational Planner):** Executes three modules in parallel—Smart Event Scheduler, Intelligent Budget Planner, and Smart Checklist.
3. **Devil's Advocate (Quality Auditor):** Independently audits Mastermind and Workhorse outputs for schedule overlaps, budget arithmetic/overspending/missing contingency, and checklist/dependency gaps.
4. **Correction Controller:** Routes Critical/High findings back to the affected component(s), enforces a strict maximum of **3 correction rounds**, preserves audit history, and runs deterministic backend validation before finalization.
5. **Human-in-the-Loop Approval:** AI validation status (`ai_validation_status`) and user approval status (`user_approval_status`) are stored separately; a plan is never marked approved until the user explicitly approves it.
