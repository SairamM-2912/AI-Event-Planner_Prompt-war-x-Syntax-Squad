import asyncio
import json
from typing import Any, Dict, List, Optional
from openai import APIConnectionError, APIStatusError, AsyncOpenAI, AuthenticationError, RateLimitError

from app.agents.prompts import (
    ASSISTANT_SYSTEM_PROMPT,
    DEVILS_ADVOCATE_PROMPT,
    MASTERMIND_SYSTEM_PROMPT,
    WORKHORSE_BUDGET_PROMPT,
    WORKHORSE_CHECKLIST_PROMPT,
    WORKHORSE_SCHEDULER_PROMPT,
)
from app.core.config import get_settings


def _get_client() -> AsyncOpenAI:
    settings = get_settings()
    if not settings.openai_configured:
        raise RuntimeError(
            "OpenAI API key is not configured. Set OPENAI_API_KEY in .env before running AI agents."
        )
    return AsyncOpenAI(api_key=settings.OPENAI_API_KEY)


async def _call_json_agent(system_prompt: str, user_payload: Dict[str, Any], model: str) -> Dict[str, Any]:
    client = _get_client()
    try:
        response = await client.chat.completions.create(
            model=model,
            temperature=0.3,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": json.dumps(user_payload, default=str)},
            ],
        )
    except AuthenticationError as exc:
        raise RuntimeError("OpenAI authentication failed. Check OPENAI_API_KEY in your environment.") from exc
    except RateLimitError as exc:
        msg = str(exc).lower()
        if "insufficient_quota" in msg or "credit_balance_exhausted" in msg:
            raise RuntimeError("OpenAI API quota/credits exhausted. Add billing credits on platform.openai.com.") from exc
        raise RuntimeError("OpenAI rate limit reached. Please retry shortly.") from exc
    except APIConnectionError as exc:
        raise RuntimeError("Unable to reach OpenAI API. Check network connectivity.") from exc
    except APIStatusError as exc:
        raise RuntimeError(f"OpenAI API error (HTTP {exc.status_code}).") from exc

    content = response.choices[0].message.content or "{}"
    return json.loads(content)


async def run_mastermind(event_context: Dict[str, Any], feedback: Optional[List[Dict[str, Any]]] = None) -> Dict[str, Any]:
    settings = get_settings()
    payload = {"event": event_context}
    if feedback:
        payload["audit_feedback_to_fix"] = feedback
    return await _call_json_agent(
        MASTERMIND_SYSTEM_PROMPT,
        payload,
        settings.OPENAI_MODEL_MASTERMIND,
    )


async def run_workhorse_scheduler(
    event_context: Dict[str, Any],
    mastermind_output: Dict[str, Any],
    feedback: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    settings = get_settings()
    payload = {"event": event_context, "mastermind_plan": mastermind_output}
    if feedback:
        payload["audit_feedback_to_fix"] = feedback
    return await _call_json_agent(
        WORKHORSE_SCHEDULER_PROMPT,
        payload,
        settings.OPENAI_MODEL_WORKHORSE,
    )


async def run_workhorse_budget(
    event_context: Dict[str, Any],
    mastermind_output: Dict[str, Any],
    feedback: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    settings = get_settings()
    payload = {"event": event_context, "mastermind_plan": mastermind_output}
    if feedback:
        payload["audit_feedback_to_fix"] = feedback
    return await _call_json_agent(
        WORKHORSE_BUDGET_PROMPT,
        payload,
        settings.OPENAI_MODEL_WORKHORSE,
    )


async def run_workhorse_checklist(
    event_context: Dict[str, Any],
    mastermind_output: Dict[str, Any],
    feedback: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    settings = get_settings()
    payload = {"event": event_context, "mastermind_plan": mastermind_output}
    if feedback:
        payload["audit_feedback_to_fix"] = feedback
    return await _call_json_agent(
        WORKHORSE_CHECKLIST_PROMPT,
        payload,
        settings.OPENAI_MODEL_WORKHORSE,
    )


async def run_workhorse_parallel(
    event_context: Dict[str, Any],
    mastermind_output: Dict[str, Any],
) -> Dict[str, Any]:
    scheduler, budget, checklist = await asyncio.gather(
        run_workhorse_scheduler(event_context, mastermind_output),
        run_workhorse_budget(event_context, mastermind_output),
        run_workhorse_checklist(event_context, mastermind_output),
    )
    return {
        "scheduler": scheduler,
        "budget": budget,
        "checklist": checklist,
    }


async def run_devils_advocate(
    event_context: Dict[str, Any],
    mastermind_output: Dict[str, Any],
    workhorse_output: Dict[str, Any],
) -> Dict[str, Any]:
    settings = get_settings()
    payload = {
        "event": event_context,
        "mastermind_output": mastermind_output,
        "workhorse_output": workhorse_output,
    }
    return await _call_json_agent(
        DEVILS_ADVOCATE_PROMPT,
        payload,
        settings.OPENAI_MODEL_DEVILS_ADVOCATE,
    )


async def run_event_assistant(
    event_context: Dict[str, Any],
    message: str,
    history: List[Dict[str, str]],
) -> Dict[str, str]:
    settings = get_settings()
    client = _get_client()
    messages: List[Dict[str, str]] = [
        {"role": "system", "content": ASSISTANT_SYSTEM_PROMPT},
        {"role": "system", "content": f"Current Event Context:\n{json.dumps(event_context, default=str)}"},
    ]
    for h in history[-8:]:
        if h.get("role") in ("user", "assistant") and h.get("content"):
            messages.append({"role": h["role"], "content": h["content"]})
    messages.append({"role": "user", "content": message})

    try:
        resp = await client.chat.completions.create(
            model=settings.OPENAI_MODEL_ASSISTANT,
            temperature=0.4,
            messages=messages,
        )
    except AuthenticationError as exc:
        raise RuntimeError("OpenAI authentication failed. Check OPENAI_API_KEY in your environment.") from exc
    except RateLimitError as exc:
        msg = str(exc).lower()
        if "insufficient_quota" in msg or "credit_balance_exhausted" in msg:
            raise RuntimeError("OpenAI API quota/credits exhausted. Add billing credits on platform.openai.com.") from exc
        raise RuntimeError("OpenAI rate limit reached. Please retry shortly.") from exc
    except (APIConnectionError, APIStatusError) as exc:
        raise RuntimeError("OpenAI Assistant request failed. Please try again.") from exc

    return {
        "reply": resp.choices[0].message.content or "",
        "model": settings.OPENAI_MODEL_ASSISTANT,
    }
