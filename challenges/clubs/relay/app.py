"""C9 Relay - two-stage unlock. Stage 2 only exists after stage 1 passes."""
import html

from flask import Flask, request

from challenges.common import StateStore, page, run_app
from challenges.crypto_utils import xor_hex
from challenges.flags import C9_STAGE1_ANSWER, C9_STAGE1_B64, FLAGS

app = Flask(__name__)
store = StateStore("relay")

STAGE2_CIPHERTEXT = xor_hex(FLAGS["C9"].encode(), C9_STAGE1_ANSWER.encode())


def _team() -> str:
    team = (request.values.get("team") or "").strip()
    return team or "anon"


def render(team: str, message: str = "", stage1_answer: str = "", stage2_answer: str = "") -> str:
    passed1 = bool(store.get(team, "stage1_passed", False))
    passed2 = bool(store.get(team, "stage2_passed", False))
    body = f"""
    <h1>Relay</h1>
    <p class="muted">Team: <code>{html.escape(team)}</code></p>
    {message}
    <div class="panel">
      <h2>Stage 1</h2>
      <p>Decode this Base64 string. Submit the decoded answer exactly.</p>
      <pre>{C9_STAGE1_B64}</pre>
      {"" if passed1 else f'''
      <form method="post" action="/stage1">
        <input type="hidden" name="team" value="{html.escape(team)}">
        <label>Stage 1 answer
          <input type="text" name="answer" value="{html.escape(stage1_answer)}" autocomplete="off">
        </label>
        <button type="submit">Submit Stage 1</button>
      </form>'''}
      {'<div class="ok">Stage 1 passed.</div>' if passed1 else ''}
    </div>
    """
    if passed1:
        if passed2:
            body += f"""
            <div class="panel">
              <h2>Stage 2</h2>
              <div class="flag">Stage 2 passed. Flag: <code>{FLAGS['C9']}</code></div>
            </div>
            """
        else:
            body += f"""
            <div class="panel">
              <h2>Stage 2</h2>
              <p>Stage 1 answer is the key. XOR-decrypt this hex ciphertext with the
              repeating-key XOR using that answer as the key.</p>
              <pre>{STAGE2_CIPHERTEXT}</pre>
              <form method="post" action="/stage2">
                <input type="hidden" name="team" value="{html.escape(team)}">
                <label>Stage 2 answer
                  <input type="text" name="answer" value="{html.escape(stage2_answer)}" autocomplete="off">
                </label>
                <button type="submit">Submit Stage 2</button>
              </form>
            </div>
            """
    else:
        body += """
        <div class="panel">
          <h2>Stage 2</h2>
          <p class="muted">Locked until Stage 1 passes.</p>
        </div>
        """
    return page("Relay", body)


@app.route("/", methods=["GET"])
def index():
    return render(_team())


@app.route("/stage1", methods=["POST"])
def stage1():
    team = _team()
    answer = request.form.get("answer", "").strip()
    if store.get(team, "stage1_passed", False):
        return render(team, '<div class="ok">Stage 1 already passed.</div>')
    if answer == C9_STAGE1_ANSWER:
        store.set(team, "stage1_passed", True)
        return render(team, '<div class="ok">Stage 1 correct. Stage 2 unlocked.</div>')
    return render(
        team,
        '<div class="bad">Wrong Stage 1 answer. Decode the Base64 carefully.</div>',
        stage1_answer=answer,
    )


@app.route("/stage2", methods=["POST"])
def stage2():
    team = _team()
    answer = request.form.get("answer", "").strip()
    if not store.get(team, "stage1_passed", False):
        return render(team, '<div class="bad">Stage 2 is locked. Pass Stage 1 first.</div>')
    if store.get(team, "stage2_passed", False):
        return render(team, '<div class="ok">Stage 2 already passed.</div>')
    if answer == FLAGS["C9"]:
        store.set(team, "stage2_passed", True)
        return render(team, '<div class="ok">Stage 2 correct.</div>')
    return render(
        team,
        '<div class="bad">Wrong Stage 2 answer. XOR the hex bytes with the Stage 1 answer.</div>',
        stage2_answer=answer,
    )


if __name__ == "__main__":
    run_app(app, "relay")
