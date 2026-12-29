"""S3 Quick Injection - easy web login bypass (SQL injection)."""
import os
import sqlite3

from flask import Flask, redirect, request, session

from challenges.common import CHALLENGE_STATE_DIR, page, run_app
from challenges.flags import FLAGS

app = Flask(__name__)
app.secret_key = "quick-injection-local-session"
DB_PATH = os.path.join(CHALLENGE_STATE_DIR, "quick_injection.sqlite3")


def _init_users():
    os.makedirs(CHALLENGE_STATE_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS users "
        "(id INTEGER PRIMARY KEY, username TEXT, password TEXT, role TEXT)"
    )
    if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        conn.executemany(
            "INSERT INTO users(username, password, role) VALUES(?, ?, ?)",
            [("admin", "S3cureAdm1n!", "admin"), ("alice", "alicepw", "user")],
        )
        conn.commit()
    conn.close()


_init_users()

LOGIN_FORM = """
<h1>Staff Portal</h1>
<p class="muted">Internal staff login. Admin area is restricted.</p>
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
    # Intentionally vulnerable: user input is interpolated into the SQL string.
    query = f"SELECT * FROM users WHERE username = '{username}' AND password = '{password}'"
    try:
        row = conn.execute(query).fetchone()
    except sqlite3.Error as exc:
        conn.close()
        return page("Error", f'<div class="bad">SQL error: {str(exc)}</div><p><a href="/">Back</a></p>')
    conn.close()
    if row is not None:
        session["user"] = row["username"]
        return redirect("/admin")
    return page(
        "Login failed",
        '<div class="bad">Invalid username or password.</div><p><a href="/">Try again</a></p>',
    )


@app.route("/admin")
def admin():
    if not session.get("user"):
        return redirect("/")
    body = f"""
    <h1>Admin Area</h1>
    <p class="muted">Logged in as {session['user']}.</p>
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
