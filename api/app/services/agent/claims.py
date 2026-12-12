"""Detect when a reply tells the employee that HR has been (or will be) contacted.

The model sometimes writes "I'll forward this to HR" without calling a ticket
tool. `run_chat` uses this check so that such a promise is only ever sent when a
ticket really exists. Offers ("Would you like me to escalate?") are not claims.
"""

from __future__ import annotations

import re

# Phrases that make a sentence an offer or a question rather than a promise.
_OFFER = re.compile(
    r"\?\s*$|\bwould you like\b|\bif you(?:'d| would)? (?:like|want|prefer|wish)\b"
    r"|\blet me know if\b|\bi (?:can|could)\b|\bhappy to\b|\b(?:shall|should) i\b"
)

_HR = r"(?:\bhr\b|\bhuman (?:hr|representative|resources)\b|\brepresentative\b|\bticket\b)"
_FIRST_PERSON = (
    r"\b(?:i've|i have|i'll|i will|i'm|i am|let me)"
    r"(?: (?:now|also|already|just|gone ahead and|going to))*"
)
_PASSIVE = r"\b(?:has|have|is|was|will|been|being|be)(?: (?:now|also|already|been|be|being))*"
_ROUTE = (
    r"(?:forward(?:ed|ing)?|flag(?:ged|ging)?|pass(?:ed|ing)?|refer(?:red|ring)?"
    r"|rout(?:e|ed|ing)|notif(?:y|ied|ying)|alert(?:ed|ing)?|rais(?:e|ed|ing)"
    r"|open(?:ed|ing)?|creat(?:e|ed|ing)|connect(?:ed|ing)?|contact(?:ed|ing)?)"
)
_ESCALATE = r"escalat(?:e|ed|ing)"

_CLAIMS = (
    # "I've escalated this" / "this has been escalated"
    re.compile(rf"(?:{_FIRST_PERSON}|{_PASSIVE}) {_ESCALATE}\b"),
    # "I'll forward your request to HR" / "your request was passed to HR"
    re.compile(rf"(?:{_FIRST_PERSON}|{_PASSIVE}) {_ROUTE}\b.*{_HR}"),
    # "An HR representative will follow up"
    re.compile(rf"{_HR}.*\bwill (?:\w+ )?(?:follow up|reach out|contact|be in touch|get back)\b"),
)


def claims_hr_contact(text: str) -> bool:
    """True if any sentence promises or reports that HR was contacted."""
    normalized = text.lower().replace("’", "'").replace("*", "")
    for sentence in re.split(r"(?<=[.!?])\s+|\n+", normalized):
        if _OFFER.search(sentence):
            continue
        if any(p.search(sentence) for p in _CLAIMS):
            return True
    return False
