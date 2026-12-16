"""Agent guardrail tests. Tools are exercised directly (deterministic RBAC), and
the dispatch loop is driven by a scripted fake LLM client (no Groq calls)."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import date, timedelta

import pytest
from sqlalchemy import select

from app.database import SessionLocal
from app.models.agent import AgentConversation, HRTicket
from app.models.enums import LeaveStatus, RBACRole
from app.models.user import User
from app.services.agent.claims import claims_hr_contact
from app.services.agent.groq_client import LLMUnavailableError
from app.services.agent.service import MAX_TOOL_ROUNDS, date_note, run_chat
from app.services.agent.tools import (
    ContactArgs,
    SearchArgs,
    SubmitLeaveArgs,
    ToolContext,
    _get_employee_contact,
    _search_policy_docs,
    _submit_leave_request,
    dispatch,
)


def _emp_user() -> User:
    db = SessionLocal()
    try:
        return db.scalar(select(User).where(User.rbac_role == RBACRole.employee).limit(1))
    finally:
        db.close()


# ---- scripted fake LLM ----

@dataclass
class FakeCall:
    id: str
    name: str
    arguments: str

    @property
    def function(self):
        return self


class FakeResponse:
    def __init__(self, content=None, tool_calls=None):
        self.content = content
        self.tool_calls = tool_calls


class ScriptedClient:
    """Yields a queue of responses, one per create() call."""

    def __init__(self, responses):
        self._responses = list(responses)
        self.calls = 0

    def create(self, messages, tools):
        self.calls += 1
        return self._responses.pop(0)


# ---- tool-level guardrails (deterministic) ----

def test_contact_never_leaks_sensitive_fields():
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.rbac_role == RBACRole.employee).limit(1))
        ctx = ToolContext(db=db, user=user)
        target = db.scalar(select(User).where(User.rbac_role == RBACRole.manager).limit(1))
        res = _get_employee_contact(ctx, ContactArgs(name_or_email=target.email))
        assert res["contacts"], "should find the colleague"
        allowed = {"name", "title", "department", "work_email", "manager"}
        for c in res["contacts"]:
            assert set(c.keys()) == allowed  # no salary / leave / address fields
    finally:
        db.close()


def test_agent_submit_creates_pending_never_approved():
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.rbac_role == RBACRole.employee).limit(1))
        ctx = ToolContext(db=db, user=user)
        start = date.today() + timedelta(days=60)
        while start.weekday() >= 5:
            start += timedelta(days=1)
        res = _submit_leave_request(
            ctx,
            SubmitLeaveArgs(leave_type="Annual", start_date=start, end_date=start, reason="trip"),
        )
        assert res["status"] == "pending"  # the agent NEVER approves
        assert "human" in res["note"].lower()
        # cleanup
        from app.models.leave import LeaveRequest
        req = db.get(LeaveRequest, res["request_id"])
        assert req.status == LeaveStatus.pending
        assert req.created_via_agent is True
        db.delete(req)
        db.commit()
    finally:
        db.close()


def test_search_ungrounded_returns_no_guess():
    db = SessionLocal()
    try:
        user = _emp_user()
        ctx = ToolContext(db=db, user=user)
        res = _search_policy_docs(ctx, SearchArgs(query="zzxqy nonsense unrelated gibberish token"))
        assert res["grounded"] is False
        assert res["results"] == []
    finally:
        db.close()


# ---- loop-level: escalation persists a ticket ----

def test_escalation_creates_ticket_via_loop():
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.rbac_role == RBACRole.employee).limit(1))
        conv = AgentConversation(user_id=user.id, title="t")
        db.add(conv)
        db.flush()

        tickets_before = db.scalar(
            select(HRTicket).where(HRTicket.raised_by_user_id == user.id).limit(1)
        )

        client = ScriptedClient(
            [
                FakeResponse(
                    content="",
                    tool_calls=[
                        FakeCall(
                            "call_1",
                            "escalate_to_hr",
                            json.dumps({"category": "harassment", "summary": "reported harassment"}),
                        )
                    ],
                ),
                FakeResponse(
                    content="I'm sorry you're dealing with this. A human HR representative will follow up with you.",
                    tool_calls=None,
                ),
            ]
        )
        reply = run_chat(
            db,
            user=user,
            conversation=conv,
            user_text="A colleague is harassing me",
            client=client,
        )
        assert "human" in reply.content.lower()
        ticket = db.scalar(
            select(HRTicket)
            .where(HRTicket.raised_by_user_id == user.id, HRTicket.category == "harassment")
            .order_by(HRTicket.id.desc())
        )
        assert ticket is not None
        assert client.calls == 2
        db.delete(ticket)
        db.commit()
    finally:
        db.close()


# ---- loop-level: policy answer cites sources ----

def test_policy_answer_collects_sources():
    db = SessionLocal()
    try:
        user = _emp_user()
        conv = AgentConversation(user_id=user.id, title="t2")
        db.add(conv)
        db.flush()
        client = ScriptedClient(
            [
                FakeResponse(
                    content="",
                    tool_calls=[
                        FakeCall("c1", "search_policy_docs", json.dumps({"query": "maternity leave"}))
                    ],
                ),
                FakeResponse(content="Maternity leave is 16 weeks. (Source: ...)", tool_calls=None),
            ]
        )
        reply = run_chat(
            db, user=user, conversation=conv, user_text="maternity leave?", client=client
        )
        assert reply.sources, "grounded answer must attach sources"
        assert any("Maternity" in s["doc_title"] or "Parental" in s["doc_title"] for s in reply.sources)
    finally:
        db.close()


# ---- API: conversations are self-scoped ----

def test_conversation_access_is_self_scoped(client, auth_headers):
    # create a conversation as employee directly
    db = SessionLocal()
    try:
        emp = db.scalar(select(User).where(User.rbac_role == RBACRole.employee).limit(1))
        conv = AgentConversation(user_id=emp.id, title="private")
        db.add(conv)
        db.commit()
        conv_id = conv.id
    finally:
        db.close()
    # a DIFFERENT user (hr_admin) must not read it
    r = client.get(f"/agent/conversations/{conv_id}", headers=auth_headers["hr_admin"])
    assert r.status_code == 404


# ---- honesty: HR-contact claims must be backed by a ticket ----

@pytest.mark.parametrize(
    "text",
    [
        "I can’t share that. I’ll forward your request to a human HR representative.",
        "I've escalated your concern.",
        "Your request has been passed to HR.",
        "A human **HR representative** will reach out to you directly.",
        "Let me flag this for HR.",
    ],
)
def test_claims_hr_contact_detected(text):
    assert claims_hr_contact(text)


@pytest.mark.parametrize(
    "text",
    [
        "I can't share that information.",
        "Would you like me to escalate this to HR?",
        "If you'd like, I'll forward this to HR.",
        "I can escalate this to a human HR representative.",
        "Your leave request is pending. Jeffrey Doyle will review it.",
        "You should notify HR at least 30 days before the intended start.",
        "I've submitted your leave request. It has been forwarded to your manager.",
    ],
)
def test_offers_and_policy_text_are_not_claims(text):
    assert not claims_hr_contact(text)


def _chat_and_tickets(responses):
    """Run one scripted turn; return (reply, client, tickets opened). Cleans up."""
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.rbac_role == RBACRole.employee).limit(1))
        before = set(db.scalars(select(HRTicket.id)))
        conv = AgentConversation(user_id=user.id, title="claims")
        db.add(conv)
        db.flush()
        client = ScriptedClient(responses)
        reply = run_chat(db, user=user, conversation=conv, user_text="hello", client=client)
        new = [t for t in db.scalars(select(HRTicket)) if t.id not in before]
        content = reply.content
        for t in new:
            db.delete(t)
        db.commit()
        return content, client, len(new)
    finally:
        db.close()


_FALSE_CLAIM = "I'll forward this to a human HR representative."


def test_unbacked_claim_is_rewritten():
    content, client, tickets = _chat_and_tickets(
        [FakeResponse(content=_FALSE_CLAIM), FakeResponse(content="I can't share that.")]
    )
    assert content == "I can't share that."
    assert client.calls == 2
    assert tickets == 0


def test_repeated_claim_opens_a_real_ticket():
    content, _, tickets = _chat_and_tickets(
        [FakeResponse(content=_FALSE_CLAIM), FakeResponse(content=_FALSE_CLAIM)]
    )
    assert content == _FALSE_CLAIM
    assert tickets == 1


def test_too_many_tool_rounds_opens_a_ticket():
    looping = [
        FakeResponse(tool_calls=[FakeCall(f"c{i}", "get_leave_balance", "{}")])
        for i in range(MAX_TOOL_ROUNDS)
    ]
    content, _, tickets = _chat_and_tickets(looping)
    assert "flagged" in content
    assert tickets == 1


# ---- API: provider failure is a clear 503, and saves nothing ----

def test_llm_failure_returns_503(client, auth_headers, monkeypatch):
    class Down:
        def create(self, messages, tools):
            raise LLMUnavailableError("down")

    monkeypatch.setattr("app.api.routes.agent.get_groq_client", lambda: Down())
    before = client.get("/agent/conversations", headers=auth_headers["employee"]).json()
    r = client.post("/agent/chat", headers=auth_headers["employee"], json={"message": "hi"})
    assert r.status_code == 503
    assert "unavailable" in r.json()["detail"]
    after = client.get("/agent/conversations", headers=auth_headers["employee"]).json()
    assert after == before


# ---- the model knows today's date ----

def test_date_note_gives_today_and_a_calendar():
    note = date_note(date(2026, 12, 16))
    assert "Wednesday, 2026-12-16" in note
    # "Tuesday of the week after next" can be read off, not worked out.
    assert "Tue 2026-12-29" in note
    assert "Wed 2027-01-06" in note and "2027-01-07" not in note


def test_every_turn_tells_the_model_the_date():
    seen = []

    class Recording(ScriptedClient):
        def create(self, messages, tools):
            seen.append(messages)
            return super().create(messages, tools)

    db = SessionLocal()
    try:
        user = _emp_user()
        conv = AgentConversation(user_id=user.id, title="date test")
        db.add(conv)
        db.flush()
        run_chat(db, user=user, conversation=conv, user_text="hi", client=Recording([FakeResponse(content="Hello")]))
        system = [m["content"] for m in seen[0] if m["role"] == "system"]
        assert any(date.today().isoformat() in c for c in system)
    finally:
        db.rollback()
        db.close()
