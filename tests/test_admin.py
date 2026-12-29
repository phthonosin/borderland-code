"""Tests for admin 2FA confirmation, destructive-action gating and team controls."""
import os
import sys
import time

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from app import create_app, game, totp  # noqa: E402
from app.db import connect, state_get, state_set  # noqa: E402

ADMIN_PASSWORD = "test-admin-pw"


@pytest.fixture
def app(tmp_path):
    return create_app({
        "TESTING": True,
        "DB_PATH": str(tmp_path / "borderland_admin_test.db"),
        "SECRET_KEY": "test-secret",
        "ADMIN_PASSWORD": ADMIN_PASSWORD,
        "ADMIN_TOTP_SECRET": "",
    })


def _db(app):
    return connect(app.config["DB_PATH"])


def make_team(app, name, password="pw"):
    db = _db(app)
    tid = game.create_team(db, name, password)
    db.close()
    return tid


def team_login(app, name, password="pw"):
    return app.test_client().post(
        "/login", data={"name": name, "password": password}
    )


def login_team_client(app, name, password="pw"):
    client = app.test_client()
    res = client.post("/login", data={"name": name, "password": password})
    assert res.status_code == 302
    return client


def admin_client(app):
    client = app.test_client()
    res = client.post("/admin/login", data={"password": ADMIN_PASSWORD})
    assert res.status_code == 302
    return client


def start_event(app):
    start = time.time()
    db = _db(app)
    state_set(db, "event_start", start)
    state_set(db, "clock_offset", 0)
    db.commit()
    db.close()
    return start


def test_totp_module_generate_verify_and_uri():
    secret = totp.generate_secret()
    assert len(secret) >= 16
    now = 1_700_000_000.0
    code = totp.totp_now(secret, now=now)
    assert len(code) == 6 and code.isdigit()
    counter = totp.verify(secret, code, now=now)
    assert counter == int(now // 30)
    assert totp.verify(secret, "000000", now=now) is None
    assert totp.verify(secret, "abcdef", now=now) is None
    # Accepted within the +/-1 step window.
    assert totp.verify(secret, code, now=now + 30) is not None
    assert totp.verify(secret, code, now=now + 90) is None
    # Lowercase / spaced secrets normalize.
    spaced = secret.lower()
    spaced = " ".join(spaced[i:i + 4] for i in range(0, len(spaced), 4))
    assert totp.verify(spaced, code, now=now) is not None
    uri = totp.provisioning_uri(secret)
    assert uri.startswith("otpauth://totp/")
    assert secret in uri


def test_confirm_and_team_pages_require_admin(app):
    tid = make_team(app, "Alpha")
    client = app.test_client()
    res = client.post("/admin/confirm", data={"action": "event_reset"})
    assert res.status_code == 302
    assert "/admin/login" in res.headers["Location"]
    res = client.get(f"/admin/teams/{tid}")
    assert res.status_code == 302
    assert "/admin/login" in res.headers["Location"]


def test_event_reset_requires_confirmation_password_fallback(app):
    tid = make_team(app, "Alpha")
    start = start_event(app)
    db = _db(app)
    db.execute(
        "INSERT INTO attempts(team_id, card_id, status, started_at, deadline_at) "
        "VALUES(?, 'S3', 'active', ?, ?)",
        (tid, start, start + 600),
    )
    db.commit()
    db.close()

    admin = admin_client(app)
    # First POST without confirmed renders the confirmation page, changes nothing.
    res = admin.post("/admin/confirm", data={"action": "event_reset"})
    assert res.status_code == 200
    assert b"Reset game state" in res.data
    assert b"Admin password" in res.data  # TOTP not configured -> fallback
    db = _db(app)
    assert db.execute("SELECT COUNT(*) FROM attempts").fetchone()[0] == 1
    db.close()

    # Wrong fallback password rejected.
    res = admin.post(
        "/admin/confirm",
        data={"action": "event_reset", "confirmed": "1", "code": "wrong-pw"},
    )
    assert res.status_code == 200
    assert b"Incorrect admin password" in res.data
    db = _db(app)
    assert db.execute("SELECT COUNT(*) FROM attempts").fetchone()[0] == 1
    db.close()

    # Correct password executes the reset; teams kept.
    res = admin.post(
        "/admin/confirm",
        data={"action": "event_reset", "confirmed": "1", "code": ADMIN_PASSWORD},
    )
    assert res.status_code == 302
    db = _db(app)
    assert db.execute("SELECT COUNT(*) FROM attempts").fetchone()[0] == 0
    assert db.execute("SELECT COUNT(*) FROM teams").fetchone()[0] == 1
    assert state_get(db, "event_start") is None
    db.close()


def test_totp_confirmation_replay_and_event_start_clock(app):
    secret = totp.generate_secret()
    app.config["ADMIN_TOTP_SECRET"] = secret
    admin = admin_client(app)

    # Page advertises TOTP, not password fallback.
    res = admin.post("/admin/confirm", data={"action": "event_start", "offset_min": "15"})
    assert res.status_code == 200
    assert b"Authenticator code" in res.data
    assert b"Admin password (TOTP not configured)" not in res.data

    base_counter = int(time.time() // 30)
    code = totp.code_at(secret, base_counter)
    next_code = totp.code_at(secret, base_counter + 1)

    # Wrong code rejected (even when it is the admin password).
    res = admin.post(
        "/admin/confirm",
        data={
            "action": "event_start",
            "offset_min": "15",
            "confirmed": "1",
            "code": ADMIN_PASSWORD,
        },
    )
    assert res.status_code == 200
    assert b"Invalid or expired" in res.data

    # Valid TOTP sets event start 15 minutes in.
    res = admin.post(
        "/admin/confirm",
        data={
            "action": "event_start",
            "offset_min": "15",
            "confirmed": "1",
            "code": code,
        },
    )
    assert res.status_code == 302
    db = _db(app)
    event_start = state_get(db, "event_start")
    assert event_start == pytest.approx(time.time() - 15 * 60, abs=10)
    db.close()

    # Same code cannot be reused for another action.
    res = admin.post(
        "/admin/confirm",
        data={
            "action": "clock",
            "delta_min": "5",
            "confirmed": "1",
            "code": code,
        },
    )
    assert res.status_code == 200
    assert b"already used" in res.data
    db = _db(app)
    assert float(state_get(db, "clock_offset", 0) or 0) == 0
    db.close()

    # Next time-step code works for the clock shift.
    res = admin.post(
        "/admin/confirm",
        data={
            "action": "clock",
            "delta_min": "5",
            "confirmed": "1",
            "code": next_code,
        },
    )
    assert res.status_code == 302
    db = _db(app)
    assert float(state_get(db, "clock_offset", 0)) == pytest.approx(5 * 60, abs=0.01)
    db.close()

    # Clock reset also goes through confirmation. Clear the replay marker so a
    # fresh current code can be used regardless of how close we are to the
    # 30-second step boundary.
    res = admin.post(
        "/admin/confirm",
        data={
            "action": "clock",
            "reset": "1",
            "delta_min": "5",
            "confirmed": "1",
            "code": next_code,
        },
    )
    assert res.status_code == 200
    assert b"already used" in res.data
    db = _db(app)
    db.execute("DELETE FROM admin_security")
    db.commit()
    db.close()
    reset_code = totp.totp_now(secret)
    res = admin.post(
        "/admin/confirm",
        data={
            "action": "clock",
            "reset": "1",
            "delta_min": "5",
            "confirmed": "1",
            "code": reset_code,
        },
    )
    assert res.status_code == 302
    db = _db(app)
    assert float(state_get(db, "clock_offset", 0) or 0) == 0
    db.close()


def test_team_edit_password_disable_logout_and_reset(app):
    tid = make_team(app, "Alpha", "secret")
    client = login_team_client(app, "Alpha", "secret")
    assert client.get("/api/state").status_code == 200
    admin = admin_client(app)

    # Team detail page.
    res = admin.get(f"/admin/teams/{tid}")
    assert res.status_code == 200
    assert b"Alpha" in res.data

    # Rename + change password: old session invalid, new password required.
    res = admin.post(
        f"/admin/teams/{tid}/edit",
        data={"name": "Beta", "password": "newpw"},
    )
    assert res.status_code == 302
    assert client.get("/api/state").status_code == 401
    assert team_login(app, "Alpha", "secret").status_code == 200
    assert team_login(app, "Beta", "secret").status_code == 200
    fresh = login_team_client(app, "Beta", "newpw")

    # Duplicate rename rejected.
    make_team(app, "Gamma", "gpw")
    admin.post(f"/admin/teams/{tid}/edit", data={"name": "Gamma", "password": ""})
    db = _db(app)
    assert db.execute("SELECT name FROM teams WHERE id=?", (tid,)).fetchone()["name"] == "Beta"
    db.close()

    # Disable logs out and blocks login.
    admin.post(f"/admin/teams/{tid}/toggle", data={"next": "/admin/"})
    assert fresh.get("/api/state").status_code == 401
    res = team_login(app, "Beta", "newpw")
    assert res.status_code == 200
    assert b"disabled" in res.data.lower()

    # Enable allows login again.
    admin.post(f"/admin/teams/{tid}/toggle", data={"next": "/admin/"})
    fresh2 = login_team_client(app, "Beta", "newpw")

    # Force logout invalidates the session without disabling the team.
    admin.post(f"/admin/teams/{tid}/logout", data={"next": "/admin/"})
    assert fresh2.get("/api/state").status_code == 401
    fresh3 = login_team_client(app, "Beta", "newpw")

    # Reset progress (confirmed) wipes attempts/ledger/unlocks, keeps team.
    start = start_event(app)
    db = _db(app)
    db.execute(
        "INSERT INTO attempts(team_id, card_id, status, started_at, deadline_at) "
        "VALUES(?, 'S3', 'won', ?, ?)",
        (tid, start, start + 600),
    )
    db.execute(
        "INSERT INTO ledger(team_id, delta_min, reason, created_at) VALUES(?, 6, 'test', ?)",
        (tid, start),
    )
    db.execute(
        "INSERT INTO level_unlocks(team_id, card_id, unlocked_at) VALUES(?, 'S3', ?)",
        (tid, start),
    )
    db.commit()
    db.close()
    res = admin.post(
        "/admin/confirm",
        data={
            "action": "team_reset",
            "team_id": str(tid),
            "next": f"/admin/teams/{tid}",
            "confirmed": "1",
            "code": ADMIN_PASSWORD,
        },
    )
    assert res.status_code == 302
    assert res.headers["Location"].endswith(f"/admin/teams/{tid}")
    db = _db(app)
    assert db.execute("SELECT COUNT(*) FROM attempts WHERE team_id=?", (tid,)).fetchone()[0] == 0
    assert db.execute("SELECT COUNT(*) FROM ledger WHERE team_id=?", (tid,)).fetchone()[0] == 0
    assert db.execute("SELECT COUNT(*) FROM level_unlocks WHERE team_id=?", (tid,)).fetchone()[0] == 0
    assert db.execute("SELECT COUNT(*) FROM teams WHERE id=?", (tid,)).fetchone()[0] == 1
    db.close()
    # Team can still play after a progress reset.
    assert fresh3.get("/api/state").status_code == 200


def test_team_delete_requires_confirmation_and_removes_data(app):
    tid = make_team(app, "Doomed")
    start = start_event(app)
    db = _db(app)
    db.execute(
        "INSERT INTO attempts(team_id, card_id, status, started_at, deadline_at) "
        "VALUES(?, 'S3', 'won', ?, ?)",
        (tid, start, start + 600),
    )
    db.commit()
    db.close()
    admin = admin_client(app)

    # Unconfirmed POST renders confirm page and does not delete.
    res = admin.post("/admin/confirm", data={"action": "team_delete", "team_id": str(tid)})
    assert res.status_code == 200
    assert b"Delete team" in res.data
    db = _db(app)
    assert db.execute("SELECT COUNT(*) FROM teams WHERE id=?", (tid,)).fetchone()[0] == 1
    db.close()

    res = admin.post(
        "/admin/confirm",
        data={
            "action": "team_delete",
            "team_id": str(tid),
            "confirmed": "1",
            "code": ADMIN_PASSWORD,
        },
    )
    assert res.status_code == 302
    db = _db(app)
    assert db.execute("SELECT COUNT(*) FROM teams WHERE id=?", (tid,)).fetchone()[0] == 0
    assert db.execute("SELECT COUNT(*) FROM attempts WHERE team_id=?", (tid,)).fetchone()[0] == 0
    db.close()


def test_admin_import_reports_added_and_skipped(app):
    make_team(app, "Existing")
    admin = admin_client(app)
    res = admin.post(
        "/admin/teams/import",
        data={"lines": "Fresh,pass1\nExisting,pass2\n,pass3"},
        follow_redirects=True,
    )
    assert res.status_code == 200
    assert b"Imported 1 team(s)" in res.data
    assert b"Skipped 2" in res.data
    db = _db(app)
    name = db.execute("SELECT name FROM teams WHERE name='Fresh'").fetchone()
    db.close()
    assert name is not None
