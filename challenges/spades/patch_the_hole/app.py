"""S6 Patch the Hole - fix a SQL injection while a script keeps attacking."""
import html
import os
import subprocess
import sys
import tempfile
import time

from flask import Flask, request

from challenges.common import page, run_app
from challenges.flags import FLAGS

app = Flask(__name__)
HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE_PATH = os.path.join(HERE, "vulnerable_app.py")

FORBIDDEN = ["import os", "subprocess", "socket", "eval(", "exec(", "__import__", "open("]

TEST_SUFFIX = """
conn = sqlite3.connect(':memory:')
conn.execute('CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, role TEXT)')
conn.executemany('INSERT INTO users (id, username, role) VALUES (?,?,?)',
                 [(1, 'alice', 'user'), (2, 'admin', 'admin')])
r = get_user(conn, 'alice')
assert r is not None, 'normal lookup failed'
assert tuple(r) == (1, 'alice', 'user'), 'normal lookup returned the wrong row'
inj = get_user(conn, "' OR '1'='1")
assert inj is None, 'SQL injection still works: OR 1=1 returned a row'
assert get_user(conn, "admin' --") is None, 'SQL injection still works: comment payload returned a row'
print('GRADE_OK')
"""


def grade_patch(code: str):
    for token in FORBIDDEN:
        if token in code:
            return False, f"Forbidden token in submission: {token}"
    harness = "import sqlite3\n" + code + "\n" + TEST_SUFFIX
    with tempfile.TemporaryDirectory() as tmp:
        try:
            proc = subprocess.run(
                [sys.executable, "-I", "-c", harness],
                cwd=tmp, capture_output=True, text=True, timeout=8,
            )
        except subprocess.TimeoutExpired:
            return False, "Your patch timed out."
    if proc.returncode == 0 and "GRADE_OK" in proc.stdout:
        return True, "All tests passed."
    err = (proc.stderr or proc.stdout or "Unknown error").strip().splitlines()
    detail = err[-1] if err else "Unknown error"
    return False, "Tests failed: " + detail


def attack_log() -> str:
    now = time.time()
    lines = []
    for i in range(5, 0, -1):
        ts = time.strftime("%H:%M:%S", time.localtime(now - i * 17))
        lines.append(
            f"[{ts}] attacker  GET /user?name=%27+OR+%271%27%3D%271  ->  200 OK  (row leaked)"
        )
    return "\n".join(lines)


def render(message: str = "", code: str = "") -> str:
    body = f"""
    <h1>Patch the Hole</h1>
    <p class="muted">The user-lookup app is under attack by an automated script.</p>
    <div class="panel">
      <h3>Attack log (live)</h3>
      <pre>{attack_log()}</pre>
    </div>
    {message}
    <div class="panel">
      <h3>1. Vulnerable source</h3>
      <p><a href="/source">Download / view vulnerable_app.py</a></p>
      <p class="muted">The bug is in <code>get_user()</code>. Keep the function name, signature and return shape.</p>
    </div>
    <div class="panel">
      <h3>2. Submit your patched file</h3>
      <form method="post" action="/submit">
        <label>Patched Python code
          <textarea name="code" rows="14" spellcheck="false">{html.escape(code)}</textarea>
        </label>
        <button type="submit">Submit patch</button>
      </form>
    </div>
    """
    return page("Patch the Hole", body)


@app.route("/")
def index():
    return render()


@app.route("/source")
def source():
    with open(SOURCE_PATH, encoding="utf-8") as fh:
        text = fh.read()
    return page("vulnerable_app.py", f"<h1>vulnerable_app.py</h1><pre>{html.escape(text)}</pre>")


@app.route("/submit", methods=["POST"])
def submit():
    code = request.form.get("code", "")
    ok, detail = grade_patch(code)
    if ok:
        msg = (
            '<div class="flag">Attack stopped. Flag: '
            f"<code>{FLAGS['S6']}</code></div>"
        )
    else:
        msg = f'<div class="bad">{html.escape(detail)}</div>'
    return render(msg, code)


if __name__ == "__main__":
    run_app(app, "patch_the_hole")
