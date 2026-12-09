# Agent Trio — Setup & Deployment Guide

## 1. Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 15+
- OpenAI API Key
- n8n instance (Cloud or self-hosted) for workflow orchestration
- Optional: SMTP server for email notifications

## 2. Environment Configuration
1. Copy `.env.example` to `.env` in the repository root.
2. Set `DATABASE_URL` to your PostgreSQL connection string (`postgresql+psycopg://user:password@host:5432/agent_trio`).
3. Set `SECRET_KEY`, `JWT_SECRET_KEY`, and `N8N_WEBHOOK_SECRET` to strong random values.
4. Set `OPENAI_API_KEY` and desired per-agent models.
5. Set `N8N_WEBHOOK_INIT_URL` and `N8N_WEBHOOK_MODIFY_URL` after importing and activating the n8n workflows.

## 3. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

## 4. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

## 5. Deployment
- **Frontend (Vercel):** Set root directory to `frontend`, build command `npm run build`, output directory `dist`, and configure `VITE_API_BASE_URL` pointing to your deployed backend `/api/v1`.
- **Backend (Render / Railway / Fly.io):** Set root directory to `backend`, run `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`, and configure all environment variables from `.env.example`.
- **Database:** Managed PostgreSQL (Neon, Supabase, RDS, or Render Postgres).
- **n8n:** n8n Cloud or self-hosted Docker instance; keep n8n's internal database separate from the `agent_trio` database.
