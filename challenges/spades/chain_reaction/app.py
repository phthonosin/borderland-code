"""S9 Chain Reaction - three-step web attack chain."""
import html
import os

from flask import Flask, Response, request

from challenges.common import CHALLENGE_STATE_DIR, page, run_app
from challenges.flags import FLAGS

app = Flask(__name__)
DATA_DIR = os.path.join(CHALLENGE_STATE_DIR, "chain_reaction")
BACKUP_DIR = os.path.join(DATA_DIR, "backups")
FLAG_FILE = os.path.join(DATA_DIR, "chain_reaction_flag.txt")
DEBUG_KEY = "diag-key-7x42"


def _setup():
    os.makedirs(BACKUP_DIR, exist_ok=True)
    with open(FLAG_FILE, "w", encoding="utf-8") as fh:
        fh.write(FLAGS["S9"] + "\n")
    with open(os.path.join(BACKUP_DIR, "logs.txt"), "w", encoding="utf-8") as fh:
        fh.write("2026-12-12 09:00:01 INFO service started\n2026-12-12 09:02:10 INFO 12 notes created\n")
    with open(os.path.join(BACKUP_DIR, "notes.txt"), "w", encoding="utf-8") as fh:
        fh.write("note 1: welcome\nnote 2: quarterly plan (draft)\n")


_setup()


@app.route("/")
def index():
    body = """
    <h1>Acme Notes</h1>
    <p class="muted">Internal note service (demo). Nothing to see on the front page.</p>
    <div class="panel">
      <p>Status: <code>ok</code></p>
    </div>
    """
    return page("Acme Notes", body)


@app.route("/robots.txt")
def robots():
    return Response(
        "User-agent: *\nDisallow: /internal/diagnostics\n",
        mimetype="text/plain",
    )


@app.route("/internal/diagnostics")
def diagnostics():
    return Response(
        '{"service": "acme-notes", "status": "ok", "debug_key": "' + DEBUG_KEY + '"}\n',
        mimetype="application/json",
    )


@app.route("/admin")
def admin():
    key = request.args.get("key", "")
    if key != DEBUG_KEY:
        return page(
            "Forbidden",
            '<div class="bad">403 Forbidden: missing or wrong key.</div>',
        ), 403
    base = f"/admin/export?key={DEBUG_KEY}"
    body = f"""
    <h1>Admin panel</h1>
    <p class="muted">Backup exports available:</p>
    <ul>
      <li><a href="{base}&amp;file=logs.txt">{base}&amp;file=logs.txt</a></li>
      <li><a href="{base}&amp;file=notes.txt">{base}&amp;file=notes.txt</a></li>
    </ul>
    <p class="muted small">Export reads files from the backups directory.</p>
    """
    return page("Admin panel", body)


@app.route("/admin/export")
def export():
    if request.args.get("key", "") != DEBUG_KEY:
        return page("Forbidden", '<div class="bad">403 Forbidden.</div>'), 403
    filename = request.args.get("file", "")
    if not filename:
        return page("Bad request", '<div class="bad">Missing file parameter.</div>'), 400
    # Intentionally vulnerable to traversal within this challenge's data folder
    # (so ../chain_reaction_flag.txt is reachable), but confined there so the
    # exploit cannot read the rest of the container filesystem or other files.
    data_root = os.path.realpath(DATA_DIR)
    path = os.path.realpath(os.path.join(BACKUP_DIR, filename))
    if os.path.commonpath([data_root, path]) != data_root:
        return page("Forbidden", '<div class="bad">403 Forbidden.</div>'), 403
    try:
        with open(path, encoding="utf-8") as fh:
            content = fh.read()
    except OSError:
        return page("Not found", f'<div class="bad">404: no such backup: {html.escape(filename)}</div>'), 404
    return page(
        "Backup export",
        f"<h1>{html.escape(filename)}</h1><pre>{html.escape(content)}</pre>",
    )


if __name__ == "__main__":
    run_app(app, "chain_reaction")
