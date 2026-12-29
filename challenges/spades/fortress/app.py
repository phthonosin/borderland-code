"""SK Fortress (optional King) - attack the ping service, then patch it."""
import html
import os
import subprocess
import sys
import tempfile

from flask import Flask, request

from challenges.common import CHALLENGE_STATE_DIR, page, run_app
from challenges.flags import FLAGS, SK_PART_A, SK_PART_B

app = Flask(__name__)
PART_A_FILE = os.path.join(CHALLENGE_STATE_DIR, "fortress_part_a.txt")
PART_A_REL = "data/challenge_state/fortress_part_a.txt"

SOURCE_SNIPPET = '''import subprocess

PART_A_FILE = "data/challenge_state/fortress_part_a.txt"

def ping(host):
    # Runs the user's host in a shell command.
    return subprocess.getoutput("ping -c 1 -W 1 " + host)
'''

FORBIDDEN = ["os.system", "os.popen", "eval(", "exec(", "__import__", "shell=True"]

TEST_HARNESS = """
import sys
__USER_CODE__
out = ping("127.0.0.1")
assert isinstance(out, str), "ping(127.0.0.1) must return a string"
assert out.strip() != "", "ping(127.0.0.1) returned nothing"
payloads = [
    "127.0.0.1; echo INJECTED",
    "127.0.0.1 && echo INJECTED",
    "$(echo INJECTED)",
    "127.0.0.1; id",
    "127.0.0.1; cat __PART_A_REL__",
]
for bad in payloads:
    try:
        res = ping(bad)
    except Exception:
        continue
    text = "" if res is None else str(res)
    assert "INJECTED" not in text, "command injection still works (echo executed)"
    assert "uid=" not in text, "command injection still works (id executed)"
    assert "BRDL{" not in text, "command injection still works (part A leaked)"
print("GRADE_OK")
"""


def _setup():
    os.makedirs(CHALLENGE_STATE_DIR, exist_ok=True)
    with open(PART_A_FILE, "w", encoding="utf-8") as fh:
        fh.write(SK_PART_A + "\n")


_setup()


def grade_patch(code: str):
    for token in FORBIDDEN:
        if token in code:
            return False, f"Forbidden token in submission: {token}"
    harness = (
        TEST_HARNESS.replace("__USER_CODE__", code)
        .replace("__PART_A_REL__", PART_A_REL)
    )
    with tempfile.TemporaryDirectory() as tmp:
        try:
            proc = subprocess.run(
                [sys.executable, "-I", "-c", harness],
                cwd=tmp, capture_output=True, text=True, timeout=15,
            )
        except subprocess.TimeoutExpired:
            return False, "Your patch timed out."
    if proc.returncode == 0 and "GRADE_OK" in proc.stdout:
        return True, "All attack tests blocked, legitimate ping still works."
    lines = (proc.stderr or proc.stdout or "Unknown error").strip().splitlines()
    return False, "Tests failed: " + (lines[-1] if lines else "Unknown error")


def render(message: str = "", code: str = "", output: str = "", host: str = "") -> str:
    body = f"""
    <h1>Fortress</h1>
    <p class="muted">Attack the vulnerable ping service to get part A, then patch the
    handler to block command injection and earn part B.</p>
    {message}
    <div class="panel">
      <h3>Attack: ping service</h3>
      <p class="muted">Part A is stored at <code>{PART_A_REL}</code> on this server.</p>
      <form method="get" action="/ping">
        <label>Host <input type="text" name="host" value="{html.escape(host)}" placeholder="127.0.0.1"></label>
        <button type="submit">Ping</button>
      </form>
      {f'<pre>{html.escape(output)}</pre>' if output else ''}
    </div>
    <div class="panel">
      <h3>Vulnerable handler source</h3>
      <pre>{html.escape(SOURCE_SNIPPET)}</pre>
      <p class="muted">Keep the function name and signature: <code>ping(host)</code> returning a string.</p>
    </div>
    <div class="panel">
      <h3>Defend: submit patched code</h3>
      <form method="post" action="/submit_patch">
        <label>Patched Python code
          <textarea name="code" rows="14" spellcheck="false">{html.escape(code)}</textarea>
        </label>
        <button type="submit">Submit patch</button>
      </form>
    </div>
    """
    return page("Fortress", body)


@app.route("/")
def index():
    return render()


@app.route("/ping")
def ping():
    host = request.args.get("host", "")
    output = ""
    if host:
        # Intentionally vulnerable: shell interpolation of user input.
        output = subprocess.getoutput("ping -c 1 -W 1 " + host)
    return render("", "", output, host)


@app.route("/submit_patch", methods=["POST"])
def submit_patch():
    code = request.form.get("code", "")
    ok, detail = grade_patch(code)
    if ok:
        msg = (
            '<div class="flag">Defense passed. Part B: '
            f"<code>{SK_PART_B}</code><br>Combine part A + part B for the final flag.</div>"
        )
    else:
        msg = f'<div class="bad">{html.escape(detail)}</div>'
    return render(msg, code)


if __name__ == "__main__":
    run_app(app, "fortress")
