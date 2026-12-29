"""H3 Phish or Real - 8 quick items, 60s penalty per wrong answer, time-boxed."""
import html
import time

from flask import Flask, request

from challenges.common import StateStore, page, run_app
from challenges.flags import FLAGS

app = Flask(__name__)
store = StateStore("phish_or_real")

BASE_SECONDS = 480
WRONG_PENALTY_SECONDS = 60

ITEMS = [
    {
        "id": 1, "channel": "Email",
        "from": "Payroll <payroll@acme-c0rp.com>",
        "to": "all-staff@acme-corp.com",
        "subject": "URGENT: Confirm your direct deposit details today",
        "body": "We are updating payroll. Click the link below and re-enter your bank "
                "account and SSN before 5 PM today or your pay will be delayed.",
        "answer": "phish",
        "why": "Lookalike sender domain (c0rp) and urgent request for bank/SSN data.",
    },
    {
        "id": 2, "channel": "SMS",
        "from": "+1-555-0142",
        "to": "You",
        "subject": "USPS: Your package is on hold",
        "body": "USPS: Your parcel could not be delivered due to an incomplete address. "
                "Update your info and pay the $0.35 fee here: hxxp://usps-redelivery.top",
        "answer": "phish",
        "why": "Suspicious .top link, tiny payment to verify a card, delivery pressure.",
    },
    {
        "id": 3, "channel": "Email",
        "from": "Hannah Lee <hannah.lee@acme-corp.com>",
        "to": "you@acme-corp.com",
        "subject": "Q3 slides - quick review before Thursday",
        "body": "Hi! Attached are the Q3 slides we reviewed in the team meeting yesterday. "
                "Could you add your numbers to slide 7 before Thursday? Thanks!",
        "answer": "real",
        "why": "Internal colleague, expected attachment, matches prior meeting.",
    },
    {
        "id": 4, "channel": "Email",
        "from": "Microsoft Account Team <no-reply@micros0ft-verify.com>",
        "to": "you@acme-corp.com",
        "subject": "Your account will be suspended in 24 hours",
        "body": "Unusual sign-in detected. Verify your identity immediately by logging in "
                "at the link below or your account will be permanently disabled.",
        "answer": "phish",
        "why": "Spoofed lookalike domain and threat of suspension with a login link.",
    },
    {
        "id": 5, "channel": "SMS",
        "from": "ACME Bank",
        "to": "You",
        "subject": "Card alert",
        "body": "ACME Bank: A $42.10 purchase at GroceryMart was approved on your card "
                "ending 4821. If this was not you, call the number on your card. Do not "
                "reply to this text.",
        "answer": "real",
        "why": "No link, no request for info, tells you to use the number on your card.",
    },
    {
        "id": 6, "channel": "Email",
        "from": "IT Helpdesk <it-support@acme-corp.com>",
        "to": "you@acme-corp.com",
        "subject": "Re: Password_Reset.pdf.exe",
        "body": "Please open the attached 'Password_Reset.pdf.exe' to complete your "
                "mandatory password reset. If you do not open it in 1 hour your access "
                "will be revoked.",
        "answer": "phish",
        "why": ".pdf.exe is an executable, not a PDF; pressure and unexpected attachment.",
    },
    {
        "id": 7, "channel": "Email",
        "from": "Amazon <shipment-tracking@amazon.com>",
        "to": "you@acme-corp.com",
        "subject": "Your package has shipped",
        "body": "Your order #112-5567812 has shipped and should arrive Wednesday. "
                "Track it in Your Orders on the Amazon website or app.",
        "answer": "real",
        "why": "Matches an expected order, no attachment or credential request.",
    },
    {
        "id": 8, "channel": "Email",
        "from": "Apex Office Supplies <billing@apex-supp1ies.com>",
        "to": "accounts@acme-corp.com",
        "subject": "Updated bank details for outstanding invoice INV-2043",
        "body": "Our bank details have changed. Please pay the outstanding invoice to the "
                "new account below and reply to confirm the change today.",
        "answer": "phish",
        "why": "Lookalike domain (supp1ies) and last-minute bank change request.",
    },
]
ITEMS_BY_ID = {item["id"]: item for item in ITEMS}


def _team() -> str:
    return (request.values.get("team") or "").strip() or "anon"


def _deadline(team: str, state: dict) -> float:
    return float(state["started_at"]) + BASE_SECONDS - WRONG_PENALTY_SECONDS * int(state.get("wrong", 0))


def _load(team: str):
    state = store.get(team, "quiz")
    if state is None:
        state = {
            "started_at": time.time(),
            "answers": {},
            "wrong": 0,
            "solved": False,
            "expired": False,
        }
        store.set(team, "quiz", state)
    # Expire once the countdown has run out.
    if not state.get("solved") and not state.get("expired"):
        if time.time() > _deadline(team, state):
            state["expired"] = True
            store.set(team, "quiz", state)
    return state


def render(team: str, state: dict, message: str = "") -> str:
    deadline = _deadline(team, state)
    left = max(0, int(deadline - time.time()))
    answered = state.get("answers", {})
    body = f"""
    <h1>Phish or Real</h1>
    <p class="muted">Team: <code>{html.escape(team)}</code> &middot;
    Time left: <strong class="mono">{left // 60}:{left % 60:02d}</strong>
    &middot; Wrong penalties: {state.get('wrong', 0)} (each &minus;{WRONG_PENALTY_SECONDS}s)</p>
    {message}
    """
    if state.get("solved"):
        body += f'<div class="flag">All eight answered in time. Flag: <code>{FLAGS["H3"]}</code></div>'
        return page("Phish or Real", body)
    if state.get("expired"):
        body += '<div class="bad">Time expired. Quiz locked out for your team.</div>'
        return page("Phish or Real", body)

    for item in ITEMS:
        prev = answered.get(str(item["id"]))
        body += f"""
        <div class="panel">
          <p class="muted">{item['channel']} &middot; Item {item['id']} of {len(ITEMS)}</p>
          <p><strong>From:</strong> {html.escape(item['from'])}<br>
          <strong>Subject:</strong> {html.escape(item['subject'])}</p>
          <pre>{html.escape(item['body'])}</pre>
        """
        if prev is not None:
            correct = prev == item["answer"]
            body += (
                f'<p>Your answer: <strong>{prev.upper()}</strong> &mdash; '
                + ('<span style="color:#3fb950">Correct</span>' if correct
                   else '<span style="color:#f85149">Wrong (+60s penalty)</span>')
                + "</p>"
            )
        else:
            body += f"""
          <form method="post" action="/answer" class="row">
            <input type="hidden" name="team" value="{html.escape(team)}">
            <input type="hidden" name="item" value="{item['id']}">
            <button type="submit" name="choice" value="real">REAL</button>
            <button type="submit" name="choice" value="phish" class="alt">PHISH</button>
          </form>
            """
        body += "</div>"
    return page("Phish or Real", body)


@app.route("/", methods=["GET"])
def index():
    team = _team()
    state = _load(team)
    return render(team, state)


@app.route("/answer", methods=["POST"])
def answer():
    team = _team()
    state = _load(team)
    if state.get("solved") or state.get("expired"):
        return render(team, state)
    try:
        item_id = str(int(request.form.get("item", "")))
    except ValueError:
        return render(team, state, '<div class="bad">Bad item.</div>')
    item = ITEMS_BY_ID.get(int(item_id))
    choice = request.form.get("choice", "").strip().lower()
    if item is None or choice not in ("real", "phish"):
        return render(team, state, '<div class="bad">Bad answer.</div>')
    if item_id in state["answers"]:
        return render(team, state, '<div class="warn">Already answered.</div>')
    state["answers"][item_id] = choice
    if choice != item["answer"]:
        state["wrong"] = int(state.get("wrong", 0)) + 1
    # Check expiry right after applying the penalty.
    if time.time() > _deadline(team, state):
        state["expired"] = True
        store.set(team, "quiz", state)
        return render(team, state)
    if len(state["answers"]) == len(ITEMS):
        state["solved"] = True
        store.set(team, "quiz", state)
        return render(team, state, '<div class="ok">Quiz complete in time.</div>')
    store.set(team, "quiz", state)
    return render(team, state)


if __name__ == "__main__":
    run_app(app, "phish_or_real")
