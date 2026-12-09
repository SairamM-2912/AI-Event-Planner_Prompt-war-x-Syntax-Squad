# Agent Trio — Production Deployment Guide

## 1. Production Architecture

| Component | Service | Root Directory |
|---|---|---|
| Frontend (React + Vite + Tailwind) | Vercel | `frontend` |
| Backend (FastAPI + Uvicorn) | Render | `backend` |
| Database (PostgreSQL 15+) | Render Managed PostgreSQL (or Neon / Supabase) | — |
| Workflow Automation | n8n Cloud | `n8n/workflows` |
| AI Provider | OpenAI API | — |

---

## 2. Phase 1: Managed PostgreSQL & Render Backend

1. In the **Render Dashboard**, click **New + -> Blueprint** and connect the GitHub repository `SairamM-2912/AI-Event-Planner_Prompt-war-x-Syntax-Squad`.
2. Render automatically reads `render.yaml` and provisions:
   - `agent-trio-db` (Managed PostgreSQL)
   - `agent-trio-api` (FastAPI web service with `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`)
3. In Render -> `agent-trio-api` -> **Environment**, fill in the `sync: false` secrets:
   - `OPENAI_API_KEY`: Your OpenAI API key.
   - `BACKEND_PUBLIC_URL`: `https://<your-render-service>.onrender.com`
   - `CORS_ORIGINS`: `https://<your-vercel-project>.vercel.app` (comma-separated if using a custom domain too).
   - `N8N_WEBHOOK_SECRET`: A strong random shared secret (must match n8n Cloud).
   - `N8N_BASE_URL`, `N8N_WEBHOOK_INIT_URL`, `N8N_WEBHOOK_MODIFY_URL` (set after n8n Cloud setup in Section 4).
4. Verify `https://<your-render-service>.onrender.com/health` returns `{"status":"ok","database":"connected",...}`.

> **Note:** `backend/app/core/config.py` automatically normalizes `postgres://` and `postgresql://` connection strings to `postgresql+psycopg://` and blocks `sqlite` when `APP_ENV=production`.

---

## 3. Phase 2: Frontend Deployment on Vercel

1. Go to https://vercel.com/new and import `SairamM-2912/AI-Event-Planner_Prompt-war-x-Syntax-Squad`.
2. Set **Root Directory** to `frontend` (`frontend/vercel.json` configures Vite build, `dist` output, and SPA rewrites).
3. Add **Environment Variable**:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com/api/v1`
4. Deploy and verify:
   - App loads at `https://<your-vercel-project>.vercel.app`
   - Direct refresh on `/events`, `/create`, and `/command-center` works without 404s.
   - Registration and login succeed against the Render backend.
5. Update `CORS_ORIGINS` on Render to include your exact Vercel URL if it changed.

---

## 4. Phase 3: n8n Cloud Integration

1. Log in to **n8n Cloud** and import all 8 workflows from `n8n/workflows/WF-01-*.json` through `WF-08-*.json`.
2. Set n8n Cloud **Environment Variables**:
   - `N8N_WEBHOOK_SECRET` = exact same secret set on Render
   - `BACKEND_PUBLIC_URL` = `https://<your-render-service>.onrender.com`
3. Set n8n Cloud **Variables** (`$vars`):
   - `WF02_MASTERMIND_ID`
   - `WF03_WORKHORSE_ID`
   - `WF04_DEVILS_ADVOCATE_ID`
   - `WF05_CORRECTION_ID`
   - `WF06_FINALIZE_ID`
4. Set `WF-08: Error Handler` as the Error Workflow on `WF-01` through `WF-07`.
5. Activate `WF-01` and `WF-07`, copy their **Production Webhook URLs**, and set `N8N_WEBHOOK_INIT_URL` and `N8N_WEBHOOK_MODIFY_URL` on Render.

---

## 5. Production Environment Variable Reference

See `.env.example` for the complete list of variables. Never commit `.env` or paste secrets into source control.

---

## 6. Troubleshooting

- **CORS error in browser:** Ensure `CORS_ORIGINS` on Render includes the exact `https://` Vercel origin with no trailing slash.
- **`503` on `/events/{id}/generate`:** Verify `OPENAI_API_KEY` is set on Render and has active billing/credits.
- **`401` on n8n callbacks:** Verify `N8N_WEBHOOK_SECRET` matches identically in both Render and n8n Cloud.
- **Database connection error on Render:** Confirm `DATABASE_URL` is linked from `agent-trio-db` and `APP_ENV=production` is set.

---

## 7. Rollback & Recovery

- **Backend / Frontend:** Use Render's **Rollback to Previous Deploy** or Vercel's **Instant Rollback** in Deployments.
- **Database Migrations:** Run `alembic downgrade -1` in Render Shell only if a schema rollback is required, and take a PostgreSQL snapshot before destructive changes.
