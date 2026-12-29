"""CK Assembly Line (King of Clubs) - web SQLi -> capture -> XOR cipher."""
import os
import sqlite3

from flask import Flask, redirect, request, session

from challenges.common import CHALLENGE_STATE_DIR, page, run_app
from challenges.flags import CK_KEY1, CK_KEY2

app = Flask(__name__)
app.secret_key = "assembly-line-local-session"
DB_PATH = os.path.join(CHALLENGE_STATE_DIR, "assembly_line.sqlite3")


def _init_users():
    os.makedirs(CHALLENGE_STATE_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS staff "
        "(id INTEGER PRIMARY KEY, username TEXT, password TEXT, role TEXT)"
    )
    if conn.execute("SELECT COUNT(*) FROM staff").fetchone()[0] == 0:
        conn.executemany(
            "INSERT INTO staff(username, password, role) VALUES(?, ?, ?)",
            [
                ("admin", "Ass3mbly!L1ne#2026", "admin"),
                ("maya", "mayapw", "staff"),
                ("devon", "devonpw", "staff"),
            ],
        )
        conn.commit()
    conn.close()


_init_users()

LOGIN_FORM = """
<h1>Assembly Line &mdash; Staff Portal</h1>
<p class="muted">Internal shift scheduling portal. Staff login only.</p>
<form method="post" action="/login" class="panel">
  <label>Username <input type="text" name="username" required></label>
  <label>Password <input type="password" name="password" required></label>
  <button type="submit">Log in</button>
</form>
<p class="muted">Hint: the login query is built by string concatenation.</p>
"""


@app.route("/")
def index():
    if session.get("staff"):
        return redirect("/dashboard")
    return page("Assembly Line", LOGIN_FORM)


@app.route("/login", methods=["POST"])
def login():
    username = request.form.get("username", "")
    password = request.form.get("password", "")
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    # Intentionally vulnerable: string-interpolated SQL.
    query = (
        f"SELECT * FROM staff WHERE username = '{username}' "
        f"AND password = '{password}'"
    )
    try:
        row = conn.execute(query).fetchone()
    except sqlite3.Error as exc:
        conn.close()
        return page("Error", f'<div class="bad">SQL error: {exc}</div><p><a href="/">Back</a></p>')
    conn.close()
    if row is not None:
        session["staff"] = row["username"]
        session["role"] = row["role"]
        return redirect("/dashboard")
    return page(
        "Login failed",
        '<div class="bad">Invalid username or password.</div><p><a href="/">Try again</a></p>',
    )


@app.route("/dashboard")
def dashboard():
    if not session.get("staff"):
        return redirect("/")
    body = f"""
    <h1>Staff Dashboard</h1>
    <p class="muted">Logged in as {session['staff']} ({session.get('role', 'staff')}).</p>
    <div class="panel">
      <h3>Shift handover note</h3>
      <p>Key 1 for the assembly payload: <code>{CK_KEY1}</code></p>
      <p class="muted">Key 2 is in the network capture: <a href="/capture.pcap">capture.pcap</a>
      (follow the UDP payload).</p>
      <p class="muted">Stage 3: take the hex payload the organizer gave you
      (ciphertext.txt) and XOR it with (Key 1 + Key 2) as the repeating key.</p>
    </div>
    <p><a href="/logout">Log out</a></p>
    """
    return page("Assembly Line - Dashboard", body)


@app.route("/capture.pcap")
def capture():
    path = os.path.join(CHALLENGE_STATE_DIR, "assembly_line_capture.pcap")
    if not os.path.exists(path):
        # Keep the link harmless if the artifact build has not run.
        return page("Not found", '<div class="bad">Capture not found.</div>'), 404
    with open(path, "rb") as fh:
        data = fh.read()
    return data, 200, {"Content-Type": "application/vnd.tcpdump.pcap"}


@app.route("/logout")
def logout():
    session.clear()
    return redirect("/")


if __name__ == "__main__":
    run_app(app, "assembly_line")
