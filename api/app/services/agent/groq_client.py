"""Groq-backed LLM client (generation only). Normalizes the SDK response into
the small shape run_chat expects."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any

from app.config import settings

logger = logging.getLogger("peopledesk.agent")


class LLMUnavailableError(RuntimeError):
    """The LLM provider could not answer -> HTTP 503."""


@dataclass
class LLMResponse:
    content: str | None
    tool_calls: list | None


class GroqClient:
    def __init__(self) -> None:
        from groq import Groq

        self._client = Groq(api_key=settings.groq_api_key)
        self._model = settings.groq_model

    def create(self, messages: list[dict], tools: list[dict]) -> LLMResponse:
        from groq import GroqError

        try:
            resp = self._client.chat.completions.create(
                model=self._model,
                messages=messages,
                tools=tools,
                tool_choice="auto",
                temperature=0.2,
            )
        except GroqError as exc:
            # Log only the provider's code and message: the full error body can
            # echo what the employee wrote.
            body = getattr(exc, "body", None)
            error = body.get("error") if isinstance(body, dict) else None
            error = error if isinstance(error, dict) else {}
            logger.error(
                "Groq request failed: type=%s model=%s status=%s code=%s message=%s",
                type(exc).__name__,
                self._model,
                getattr(exc, "status_code", None),
                error.get("code"),
                error.get("message"),
            )
            raise LLMUnavailableError("LLM provider request failed") from exc
        msg = resp.choices[0].message
        return LLMResponse(content=msg.content, tool_calls=msg.tool_calls or None)


def get_groq_client() -> GroqClient:
    return GroqClient()
