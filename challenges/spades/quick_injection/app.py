"""S3 Quick Injection - easy SQL injection login bypass with a real username."""
import html
import os
import sqlite3

from flask import Flask, redirect, request, session

from challenges.common import CHALLENGE_STATE_DIR, page, run_app
from challenges.flags import FLAGS

app = Flask(__name__)
app.secret_key = "quick-injection-local-session"
DB_PATH = os.path.join(CHALLENGE_STATE_DIR, "quick_injection.sqlite3")

SEED_USERS = [
    ("admin", "S3cureAdm1n!", "admin"),
    ("administrator", "Adm1nistr4t0r!", "admin"),
    ("alice", "alicepw", "user"),
    ("bob", "bobpw", "user"),
]


def _init_users():
    os.makedirs(CHALLENGE_STATE_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS users "
        "(id INTEGER PRIMARY KEY, username TEXT UNIQUE, password TEXT, role TEXT)"
    )
    for username, password, role in SEED_USERS:
        # Idempotent seeding so persistent volumes pick up new staff accounts.
        exists = conn.execute(
            "SELECT 1 FROM users WHERE username=?", (username,)
        ).fetchone()
        if exists is None:
            conn.execute(
                "INSERT INTO users(username, password, role) VALUES(?, ?, ?)",
                (username, password, role),
            )
    conn.commit()
    conn.close()


_init_users()

LOGIN_FORM = """
<h1>Staff Portal</h1>
<p class="muted">Internal staff login. Admin area is restricted to staff accounts.</p>
<form method="post" action="/login" class="panel">
  <label>Username <input type="text" name="username" required></label>
  <label>Password <input type="password" name="password" required></label>
  <button type="submit">Log in</button>
</form>
"""


@app.route("/")
def index():
    if session.get("user"):
        return redirect("/admin")
    return page("Staff Portal", LOGIN_FORM)


@app.route("/login", methods=["POST"])
def login():
    username = request.form.get("username", "")
    password = request.form.get("password", "")
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    # Intentionally vulnerable: both fields are interpolated into the SQL
    # string. Starting the username with a real account (e.g. admin' or 1=1--)
    # makes the query return real rows and bypasses the password check.
    query = f"SELECT * FROM users WHERE username = '{username}' AND password = '{password}'"
    try:
        row = conn.execute(query).fetchone()
    except sqlite3.Error as exc:
        conn.close()
        return page("Error", f'<div class="bad">SQL error: {html.escape(str(exc))}</div><p><a href="/">Back</a></p>')
    conn.close()
    if row is not None:
        session["user"] = row["username"]
        session["role"] = row["role"]
        return redirect("/admin")
    return page(
        "Login failed",
        '<div class="bad">Invalid username or password.</div><p><a href="/">Try again</a></p>',
    )


@app.route("/admin")
def admin():
    if not session.get("user"):
        return redirect("/")
    if session.get("role") != "admin":
        return page(
            "Access denied",
            '<div class="bad">Admin access required. This account is not an administrator.</div>'
            '<p><a href="/logout">Log out</a></p>',
        ), 403
    body = f"""
    <h1>Admin Area</h1>
    <p class="muted">Logged in as {html.escape(session['user'])}.</p>
    <div class="flag">Flag: <code>{FLAGS['S3']}</code></div>
    <p><a href="/logout">Log out</a></p>
    """
    return page("Admin Area", body)


@app.route("/logout")
def logout():
    session.clear()
    return redirect("/")


if __name__ == "__main__":
    run_app(app, "quick_injection")
