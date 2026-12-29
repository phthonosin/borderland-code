"""D6 Logic Gate - 5 attempts per team, solve the hash/boolean puzzle."""
import hashlib
import html

from flask import Flask, request

from challenges.common import StateStore, page, run_app
from challenges.flags import FLAGS, LOGIC_HASH_PREFIX, LOGIC_N

app = Flask(__name__)
store = StateStore("logic_gate")
MAX_ATTEMPTS = 5


def check_answer(raw: str) -> bool:
    raw = raw.strip()
    if not raw.isdigit():
        return False
    n = int(raw)
    digits = [int(c) for c in raw]
    if len(set(digits)) != len(digits):
        return False
    if sum(digits) != 26:
        return False
    if n % 97 != 42:
        return False
    if (n & 0xFF) != 0x2A:
        return False
    if hashlib.sha256(str(n).encode()).hexdigest()[:4] != LOGIC_HASH_PREFIX:
        return False
    return n == LOGIC_N  # only 5-digit solution accepted


def _team() -> str:
    return (request.values.get("team") or "").strip() or "anon"


def render(team: str, message: str = "", answer: str = "") -> str:
    solved = bool(store.get(team, "solved", False))
    used = int(store.get(team, "attempts", 0))
    remaining = max(0, MAX_ATTEMPTS - used)
    body = f"""
    <h1>Logic Gate</h1>
    <p class="muted">Team: <code>{html.escape(team)}</code> &middot;
    Attempts left: <strong>{remaining}</strong> / {MAX_ATTEMPTS}</p>
    {message}
    <div class="panel">
      <p>Find a 5-digit number N such that:</p>
      <ul>
        <li>all 5 digits are distinct</li>
        <li>the digit sum is 26</li>
        <li>N mod 97 = 42</li>
        <li>N AND 0xFF = 0x2A</li>
        <li>sha256(str(N)) starts with <code>{LOGIC_HASH_PREFIX}</code></li>
      </ul>
    </div>
    """
    if solved:
        body += f'<div class="flag">Gate open. Flag: <code>{FLAGS["D6"]}</code></div>'
    elif remaining <= 0:
        body += '<div class="bad">No attempts left. Gate locked for your team.</div>'
    else:
        body += f"""
        <div class="panel">
          <form method="post" action="/submit">
            <input type="hidden" name="team" value="{html.escape(team)}">
            <label>Enter N
              <input type="text" name="answer" value="{html.escape(answer)}" autocomplete="off">
            </label>
            <button type="submit">Check</button>
          </form>
        </div>
        """
    return page("Logic Gate", body)


@app.route("/", methods=["GET"])
def index():
    return render(_team())


@app.route("/submit", methods=["POST"])
def submit():
    team = _team()
    answer = request.form.get("answer", "").strip()
    if store.get(team, "solved", False):
        return render(team, '<div class="ok">Already solved.</div>')
    used = int(store.get(team, "attempts", 0))
    if used >= MAX_ATTEMPTS:
        return render(team, '<div class="bad">No attempts left.</div>')
    if check_answer(answer):
        store.set(team, "solved", True)
        return render(team, '<div class="ok">Correct. Gate open.</div>')
    used += 1
    store.set(team, "attempts", used)
    left = MAX_ATTEMPTS - used
    return render(
        team,
        f'<div class="bad">Wrong. {left} attempt(s) left.</div>',
        answer=answer,
    )


if __name__ == "__main__":
    run_app(app, "logic_gate")
