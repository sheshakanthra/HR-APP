"""Transparent, hand-rolled tool-dispatch loop over Groq (no agent framework).

The LLM client is injected so tests can drive the loop deterministically without
calling Groq. Every user/assistant/tool message and every tool call is persisted.
"""

from __future__ import annotations

import json
from datetime import date, timedelta
from typing import Any, Protocol

from sqlalchemy.orm import Session

from app.models.agent import AgentConversation, AgentMessage
from app.models.user import User
from app.services.agent.claims import claims_hr_contact
from app.services.agent.prompt import SYSTEM_PROMPT
from app.services.agent.tools import ToolContext, dispatch, groq_tool_schemas

MAX_TOOL_ROUNDS = 5


def date_note(today: date | None = None) -> str:
    """Today's date and the next three weeks, sent with every turn.

    Without it the model resolves "next Monday" against its training data and
    books the wrong days. The calendar is there because models also slip on
    weekday arithmetic ("Tuesday of the week after next"); reading a date off
    a list is reliable, and it costs about 100 tokens.
    """
    today = today or date.today()
    days = ", ".join(
        f"{d:%a} {d.isoformat()}" for d in (today + timedelta(days=i) for i in range(1, 22))
    )
    return (
        f"Today is {today:%A}, {today.isoformat()}. Resolve relative dates such as "
        "'tomorrow' or 'next Monday' from this date, and state the exact dates "
        "back to the employee.\n"
        f"Calendar for the next three weeks: {days}"
    )

TICKET_TOOLS = ("escalate_to_hr", "flag_for_human_review")

# Sent back to the model when it promises HR contact without opening a ticket.
UNBACKED_CLAIM_NOTE = (
    "Your draft reply says HR was or will be contacted, but no ticket was opened "
    "for this message, so that is not true. If this needs a human, call "
    "`escalate_to_hr` or `flag_for_human_review` now. Otherwise rewrite the reply "
    "without that statement. Do not mention this note."
)


class LLMClient(Protocol):
    def create(self, messages: list[dict], tools: list[dict]) -> Any:  # pragma: no cover
        """Return an object with .content (str|None) and .tool_calls (list|None).

        Each tool_call has: .id, .function.name, .function.arguments (JSON str).
        """
        ...


def run_chat(
    db: Session,
    *,
    user: User,
    conversation: AgentConversation,
    user_text: str,
    client: LLMClient,
) -> AgentMessage:
    ctx = ToolContext(db=db, user=user)

    # Persist the user's message.
    db.add(AgentMessage(conversation_id=conversation.id, role="user", content=user_text))
    db.flush()

    # Rebuild the running transcript for the model.
    messages: list[dict] = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "system", "content": date_note()},
    ]
    for m in conversation.messages:
        if m.role == "user":
            messages.append({"role": "user", "content": m.content})
        elif m.role == "assistant":
            messages.append({"role": "assistant", "content": m.content or ""})
        # persisted tool rows are omitted from replay to keep history simple

    tools = groq_tool_schemas()
    collected_sources: list[dict] = []
    ticket_opened = False
    claim_challenged = False

    for _round in range(MAX_TOOL_ROUNDS):
        response = client.create(messages=messages, tools=tools)
        tool_calls = getattr(response, "tool_calls", None) or []
        content = getattr(response, "content", None) or ""

        if not tool_calls:
            if not ticket_opened and claims_hr_contact(content):
                if not claim_challenged:
                    claim_challenged = True
                    messages.append({"role": "assistant", "content": content})
                    messages.append({"role": "system", "content": UNBACKED_CLAIM_NOTE})
                    continue
                # Still promising HR contact: open the ticket so it is true.
                _open_ticket(ctx, conversation, user_text)
            final = AgentMessage(
                conversation_id=conversation.id,
                role="assistant",
                content=content,
                sources=collected_sources or None,
            )
            db.add(final)
            db.commit()
            db.refresh(final)
            return final

        # Assistant turn requesting tools.
        assistant_tc = [
            {
                "id": tc.id,
                "type": "function",
                "function": {"name": tc.function.name, "arguments": tc.function.arguments},
            }
            for tc in tool_calls
        ]
        messages.append({"role": "assistant", "content": content, "tool_calls": assistant_tc})

        for tc in tool_calls:
            name = tc.function.name
            try:
                args = json.loads(tc.function.arguments or "{}")
            except json.JSONDecodeError:
                args = {}
            result, audit_meta = dispatch(ctx, name, args)
            if name in TICKET_TOOLS and audit_meta["status"] == "ok":
                ticket_opened = True

            if name == "search_policy_docs" and result.get("grounded"):
                for r in result["results"]:
                    collected_sources.append(
                        {"doc_title": r["doc_title"], "doc_version": r["doc_version"]}
                    )

            # Persist the tool call (name, args-minus-PII, status).
            db.add(
                AgentMessage(
                    conversation_id=conversation.id,
                    role="tool",
                    content=json.dumps(result)[:4000],
                    tool_calls=audit_meta,
                )
            )
            db.flush()

            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": tc.id,
                    "name": name,
                    "content": json.dumps(result),
                }
            )

    # Safety valve: too many tool rounds. The reply promises a human, so make sure
    # a ticket exists.
    if not ticket_opened:
        _open_ticket(ctx, conversation, user_text)
    final = AgentMessage(
        conversation_id=conversation.id,
        role="assistant",
        content="I wasn't able to complete that. I've flagged it for a human HR representative.",
        sources=collected_sources or None,
    )
    db.add(final)
    db.commit()
    db.refresh(final)
    return final


def _open_ticket(ctx: ToolContext, conversation: AgentConversation, user_text: str) -> None:
    """Open an HR ticket on the agent's behalf, persisted like any other tool call."""
    result, audit_meta = dispatch(ctx, "flag_for_human_review", {"reason": user_text})
    ctx.db.add(
        AgentMessage(
            conversation_id=conversation.id,
            role="tool",
            content=json.dumps(result)[:4000],
            tool_calls=audit_meta,
        )
    )
    ctx.db.flush()
