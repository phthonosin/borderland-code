"""Tests for the Borderland Protocol platform: phases, visa, unlocks, Joker, admin."""
import os
import sys
import time

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from app import create_app, game  # noqa: E402
from app.db import connect, state_set  # noqa: E402
from challenges import flags as F  # noqa: E402
from config import ADMIN_PASSWORD, EVENT  # noqa: E402


@pytest.fixture
def app(tmp_path):
    return create_app({
        "TESTING": True,
        "DB_PATH": str(tmp_path / "borderland_test.db"),
        "SECRET_KEY": "test-secret",
    })


def _db(app):
    return connect(app.config["DB_PATH"])


def make_team(app, name, password="pw"):
    db = _db(app)
    tid = game.create_team(db, name, password)
    db.close()
    return tid


def login_client(app, name, password="pw"):
    client = app.test_client()
    res = client.post("/login", data={"name": name, "password": password})
    assert res.status_code == 302
    return client


def start_event(app, start=None):
    start = time.time() if start is None else start
    db = _db(app)
    state_set(db, "event_start", start)
    state_set(db, "clock_offset", 0)
    db.commit()
    db.close()
    return start


def jump_to(app, start, minute):
    db = _db(app)
    state_set(db, "clock_offset", start + minute * 60.0 - time.time())
    db.commit()
    db.close()


def card_state(client, card_id):
    data = client.get("/api/state").get_json()
    return next(c for c in data["cards"] if c["id"] == card_id), data


def test_phase_schedule_is_sequential_and_non_overlapping():
    phases = EVENT["phases"]
    assert phases[0]["start_min"] == 0
    for prev, cur in zip(phases, phases[1:]):
        assert prev["end_min"] == cur["start_min"]
    assert phases[-1]["end_min"] == EVENT["duration_min"]


def test_login_and_phase_gating(app):
    make_team(app, "Alpha", "secret")
    bad = app.test_client().post("/login", data={"name": "Alpha", "password": "nope"})
    assert b"Wrong team name or password" in bad.data

    client = login_client(app, "Alpha", "secret")
    # Not started yet.
    res = client.post("/api/card/S3/start")
    assert res.status_code == 400
    assert "not open" in res.get_json()["error"].lower()

    start = start_event(app)
    # Welcome phase (minute 0): Phase 1 cards closed.
    res = client.post("/api/card/S3/start")
    assert res.status_code == 400

    jump_to(app, start, 16)
    res = client.post("/api/card/S3/start")
    assert res.status_code == 200
    card, data = card_state(client, "S3")
    assert card["status"] == "active"
    assert data["active_attempt"]["card_id"] == "S3"
    assert data["team"]["visa_at_zero"] is False
    # Joker level is invisible to non-finalists (and before Phase 3).
    assert all(c["id"] != "JK" for c in data["cards"])
    assert data["joker"] == {"finalist": False}
    assert client.get("/card/JK").status_code == 404


def test_correct_flag_awards_points_and_visa(app):
    make_team(app, "Winners")
    start = start_event(app)
    jump_to(app, start, 16)
    client = login_client(app, "Winners")
    assert client.post("/api/card/S3/start").status_code == 200
    res = client.post("/api/card/S3/submit", json={"flag": F.FLAGS["S3"]})
    assert res.status_code == 200
    payload = res.get_json()
    assert payload["result"]["result"] == "won"
    state = payload["state"]
    assert state["team"]["points"] == 30
    # Visa only ticks inside the level; submit is immediate, +6 min gain -> ~96.
    assert 95.9 < state["team"]["visa_raw_min"] < 96.2
    card, _ = card_state(client, "S3")
    assert card["status"] == "won"
    # One attempt per card per team.
    res = client.post("/api/card/S3/start")
    assert res.status_code == 400
    assert "already attempted" in res.get_json()["error"].lower()


def test_wrong_flag_fails_card_immediately(app):
    make_team(app, "Sinners")
    start = start_event(app)
    jump_to(app, start, 16)
    client = login_client(app, "Sinners")
    assert client.post("/api/card/S3/start").status_code == 200
    res = client.post("/api/card/S3/submit", json={"flag": "BRDL{wrong}"})
    assert res.status_code == 200
    payload = res.get_json()
    assert payload["result"]["result"] == "failed"
    state = payload["state"]
    assert state["team"]["points"] == 0
    # 90 - 3 penalty = 87 (no real-time decay outside the level).
    assert 86.9 < state["team"]["visa_raw_min"] < 87.2
    card, _ = card_state(client, "S3")
    assert card["status"] == "failed"
    assert card["attempt"]["wrong_tries"] == 0
    assert client.post("/api/card/S3/start").status_code == 400


def test_one_active_attempt_and_abandon(app):
    make_team(app, "Busy")
    start = start_event(app)
    jump_to(app, start, 16)
    client = login_client(app, "Busy")
    assert client.post("/api/card/S6/start").status_code == 200
    res = client.post("/api/card/S9/start")
    assert res.status_code == 400
    assert "current card" in res.get_json()["error"].lower()
    card6, _ = card_state(client, "S6")
    assert card6["status"] == "active"
    card9, _ = card_state(client, "S9")
    assert card9["status"] == "busy"

    res = client.post("/api/card/S6/abandon")
    assert res.status_code == 200
    assert res.get_json()["result"]["result"] == "failed"
    card6, data = card_state(client, "S6")
    assert card6["status"] == "failed"
    assert data["team"]["visa_at_zero"] is False
    # Abandoning deducts V=6 from visa (outside-level time does not decay).
    assert 83.9 < data["team"]["visa_raw_min"] < 84.2


def test_timeout_resolves_attempt(app):
    make_team(app, "Slow")
    start = start_event(app)
    jump_to(app, start, 16)
    client = login_client(app, "Slow")
    assert client.post("/api/card/S9/start").status_code == 200
    jump_to(app, start, 32)
    card, data = card_state(client, "S9")
    assert card["status"] == "failed"
    assert card["attempt"]["status"] == "failed"
    assert data["team"]["points"] == 0
    # 15 min inside the level (limit 15) + 9 min fail penalty = 90 - 24 = 66.
    assert 65.9 < data["team"]["visa_raw_min"] < 66.2
    db = _db(app)
    row = db.execute(
        "SELECT delta_min, reason FROM ledger WHERE card_id='S9' AND reason='timeout'"
    ).fetchone()
    db.close()
    assert row is not None and row["delta_min"] == -9
    # Visa stays frozen after the attempt ends even as the global clock moves.
    jump_to(app, start, 60)
    _, data = card_state(client, "S9")
    assert 65.9 < data["team"]["visa_raw_min"] < 66.2


def test_king_unlock_and_admin_gm_resolve(app):
    make_team(app, "Mixed")
    make_team(app, "Locked")
    make_team(app, "Partial")
    make_team(app, "Hearts")
    start = start_event(app)

    jump_to(app, start, 16)
    # Any 3 won number cards unlock a King - no suit or rank requirements.
    mixed = login_client(app, "Mixed")
    for cid in ("S3", "C3", "D3"):
        assert mixed.post(f"/api/card/{cid}/start").status_code == 200
        r = mixed.post(f"/api/card/{cid}/submit", json={"flag": F.FLAGS[cid]}).get_json()
        assert r["result"]["result"] == "won"

    hearts = login_client(app, "Hearts")
    for cid in ("H3", "H6", "H9"):
        assert hearts.post(f"/api/card/{cid}/start").status_code == 200
        r = hearts.post(f"/api/card/{cid}/submit", json={"flag": F.FLAGS[cid]}).get_json()
        assert r["result"]["result"] == "won"

    partial = login_client(app, "Partial")
    for cid in ("S3", "S6"):
        assert partial.post(f"/api/card/{cid}/start").status_code == 200
        r = partial.post(f"/api/card/{cid}/submit", json={"flag": F.FLAGS[cid]}).get_json()
        assert r["result"]["result"] == "won"

    locked = login_client(app, "Locked")
    jump_to(app, start, 91)

    # No number cards -> locked. Only 2 number cards -> still locked.
    for client in (locked, partial):
        res = client.post("/api/card/SK/start")
        assert res.status_code == 400
        assert "any 3 number cards" in res.get_json()["error"].lower()

    # Three 3-valued cards from different suits unlock any King.
    res = mixed.post("/api/card/CK/start")
    assert res.status_code == 200
    res = mixed.post("/api/card/CK/submit", json={"flag": F.FLAGS["CK"]})
    assert res.get_json()["result"]["result"] == "won"
    assert res.get_json()["state"]["team"]["points"] == 30 + 30 + 30 + 130

    # Hearts King is role-play: flag submit rejected, admin resolves.
    res = hearts.post("/api/card/HK/start")
    assert res.status_code == 200
    res = hearts.post("/api/card/HK/submit", json={"flag": "anything"})
    assert res.status_code == 400
    assert "organizer" in res.get_json()["error"].lower()

    db = _db(app)
    att = db.execute("SELECT id FROM attempts WHERE card_id='HK' AND status='active'").fetchone()
    db.close()

    admin = app.test_client()
    login = admin.post("/admin/login", data={"password": ADMIN_PASSWORD})
    assert login.status_code == 302
    res = admin.post(f"/admin/attempts/{att['id']}/resolve", data={"action": "win"})
    assert res.status_code == 302

    card, data = card_state(hearts, "HK")
    assert card["status"] == "won"
    assert data["team"]["points"] == 30 + 60 + 90 + 130


def _insert_won(db, team_id, card_id, finished_at, meta="{}"):
    db.execute(
        "INSERT INTO attempts(team_id, card_id, status, started_at, deadline_at, finished_at, meta) "
        "VALUES(?, ?, 'won', ?, ?, ?, ?)",
        (team_id, card_id, finished_at - 60, finished_at, finished_at, meta),
    )


def test_joker_top5_snapshot_stage1_twist_and_stage2(app):
    start = start_event(app)
    t0 = start
    ids = {}
    for name in ["J1", "J2", "J3", "J4", "J5", "J6"]:
        ids[name] = make_team(app, name)

    db = _db(app)
    plan = {
        "J1": ["S9", "C9", "C6"],   # 240
        "J2": ["S9", "C9", "C3"],   # 210
        "J3": ["S9", "C9"],         # 180
        "J4": ["S9", "C6"],         # 150
        "J5": ["S9", "C3"],         # 120
        "J6": ["S9"],               # 90
    }
    for idx, (name, cards) in enumerate(plan.items()):
        for cid in cards:
            _insert_won(db, ids[name], cid, t0 - 100 + idx)
    db.commit()
    db.close()

    jump_to(app, start, 150.5)  # Phase 3 open; twist at minute 160.
    j1 = login_client(app, "J1")
    j2 = login_client(app, "J2")
    j6 = login_client(app, "J6")

    # Top 5 only; J6 is 6th.
    res = j6.post("/api/card/JK/start")
    assert res.status_code == 400
    assert "top 5" in res.get_json()["error"].lower()
    state6 = j6.get("/api/state").get_json()
    assert state6["joker"] == {"finalist": False}
    assert all(c["id"] != "JK" for c in state6["cards"])
    assert j6.get("/card/JK").status_code == 404

    state1 = j1.get("/api/state").get_json()
    assert state1["joker"]["finalist"] is True
    assert any(c["id"] == "JK" for c in state1["cards"])
    assert j1.get("/card/JK").status_code == 200
    assert state1["joker"]["stage1_b64"] == "Qk9SREVS"
    assert state1["joker"]["twist_revealed"] is False
    assert "twist_text" not in state1["joker"]

    # Start Joker, Stage 1 accepted; Stage 2 final answer waits before twist.
    assert j1.post("/api/card/JK/start").status_code == 200
    r = j1.post("/api/card/JK/submit", json={"flag": "JOKER{BORDER}"}).get_json()
    assert r["result"]["result"] == "stage1_ok"
    r = j1.post("/api/card/JK/submit", json={"flag": "JOKER{ADAPT_AND_SURVIVE}"}).get_json()
    assert r["result"]["result"] == "wait"
    assert j1.get("/api/state").get_json()["cards"][-1]["status"] == "active"

    # Wrong submission before twist does not fail the card (J2).
    assert j2.post("/api/card/JK/start").status_code == 200
    r = j2.post("/api/card/JK/submit", json={"flag": "JOKER{NOPE}"}).get_json()
    assert r["result"]["result"] == "wrong_stage1"
    card2, _ = card_state(j2, "JK")
    assert card2["status"] == "active"

    # Twist at minute 160.
    jump_to(app, start, 161)
    state1 = j1.get("/api/state").get_json()
    assert state1["joker"]["twist_revealed"] is True
    assert "Reverse" in state1["joker"]["twist_text"]

    # Stage 2 with flipped key wins J1.
    r = j1.post("/api/card/JK/submit", json={"flag": "JOKER{ADAPT_AND_SURVIVE}"}).get_json()
    assert r["result"]["result"] == "won"
    state = r["state"]
    assert state["team"]["points"] == 240 + 150
    db = _db(app)
    led = db.execute(
        "SELECT delta_min FROM ledger WHERE team_id=? AND card_id='JK' ORDER BY id DESC LIMIT 1",
        (ids["J1"],),
    ).fetchone()
    db.close()
    assert led["delta_min"] == 30

    # J2 wrong after twist fails the card and loses 15 visa minutes.
    r = j2.post("/api/card/JK/submit", json={"flag": "JOKER{NOPE}"}).get_json()
    assert r["result"]["result"] == "failed"
    db = _db(app)
    led = db.execute(
        "SELECT delta_min FROM ledger WHERE team_id=? AND card_id='JK' ORDER BY id DESC LIMIT 1",
        (ids["J2"],),
    ).fetchone()
    db.close()
    assert led["delta_min"] == -15


def test_joker_locked_outside_phase3_and_before_snapshot(app):
    make_team(app, "Eager")
    start = start_event(app)
    jump_to(app, start, 91)
    client = login_client(app, "Eager")
    res = client.post("/api/card/JK/start")
    assert res.status_code == 400
    assert "not open" in res.get_json()["error"].lower()
    res = client.post("/api/card/JK/start")
    assert res.status_code == 400


def test_visa_zero_gentle_and_hard_modes(app):
    make_team(app, "BrokeGentle")
    make_team(app, "BrokeHard")
    start = start_event(app)
    jump_to(app, start, 16)

    db = _db(app)
    for name in ("BrokeGentle", "BrokeHard"):
        tid = db.execute("SELECT id FROM teams WHERE name=?", (name,)).fetchone()["id"]
        db.execute(
            "INSERT INTO ledger(team_id, delta_min, reason, card_id, created_at) "
            "VALUES(?, -200, 'test debt', NULL, ?)",
            (tid, start + 16 * 60),
        )
    db.commit()
    db.close()

    gentle = login_client(app, "BrokeGentle")
    state = gentle.get("/api/state").get_json()
    assert state["team"]["visa_at_zero"] is True
    assert state["team"]["eliminated"] is False
    res = gentle.post("/api/card/S3/start")
    assert res.status_code == 200  # gentle: keep playing for points

    hard = login_client(app, "BrokeHard")
    old = EVENT["visa_zero_mode"]
    EVENT["visa_zero_mode"] = "hard"
    try:
        state = hard.get("/api/state").get_json()
        assert state["team"]["eliminated"] is True
        res = hard.post("/api/card/S3/start")
        assert res.status_code == 400
        assert "visa" in res.get_json()["error"].lower()
        card, _ = card_state(hard, "S3")
        assert card["status"] == "eliminated"
    finally:
        EVENT["visa_zero_mode"] = old


def test_two_clocks_global_runs_visa_only_ticks_in_level(app):
    make_team(app, "Clocks")
    start = start_event(app)
    jump_to(app, start, 16)
    client = login_client(app, "Clocks")

    # Outside a level: global clock advances, visa stays frozen at 90.
    jump_to(app, start, 45)
    _, data = card_state(client, "S3")
    assert data["event"]["elapsed_sec"] == pytest.approx(45 * 60, abs=1)
    assert data["team"]["visa_raw_min"] == pytest.approx(90, abs=0.01)
    assert data["team"]["visa_running"] is False

    # Enter a level: visa starts ticking down while inside it.
    assert client.post("/api/card/S3/start").status_code == 200
    jump_to(app, start, 50)
    card, data = card_state(client, "S3")
    assert card["status"] == "active"
    assert data["team"]["visa_running"] is True
    assert data["team"]["visa_raw_min"] == pytest.approx(85, abs=0.05)
    assert data["event"]["elapsed_sec"] == pytest.approx(50 * 60, abs=1)

    # Win: +6 min, then visa freezes again once the level ends.
    res = client.post("/api/card/S3/submit", json={"flag": F.FLAGS["S3"]})
    assert res.get_json()["result"]["result"] == "won"
    visa_after_win = res.get_json()["state"]["team"]["visa_raw_min"]
    assert visa_after_win == pytest.approx(91, abs=0.05)
    jump_to(app, start, 80)
    _, data = card_state(client, "S3")
    assert data["event"]["elapsed_sec"] == pytest.approx(80 * 60, abs=1)
    assert data["team"]["visa_raw_min"] == pytest.approx(visa_after_win, abs=0.01)
    assert data["team"]["visa_running"] is False


def test_level_code_release_edit_hide_reset(app):
    make_team(app, "Coded")
    make_team(app, "Other")
    start = start_event(app)
    jump_to(app, start, 16)
    team = login_client(app, "Coded")
    other = login_client(app, "Other")

    # Default: no code, level available.
    card, _ = card_state(team, "S3")
    assert card["status"] == "available"
    assert card["code_required"] is False
    assert team.get("/card/S3").status_code == 200

    admin = app.test_client()
    assert admin.post("/admin/login", data={"password": ADMIN_PASSWORD}).status_code == 302

    # Release (blank = auto-generated) -> code required, level locked.
    assert admin.post("/admin/codes/S3/release", data={"code": ""}).status_code == 302
    db = _db(app)
    row = db.execute("SELECT code, state FROM level_codes WHERE card_id='S3'").fetchone()
    db.close()
    assert row is not None and row["state"] == "released" and row["code"]
    card, _ = card_state(team, "S3")
    assert card["status"] == "code_locked"
    assert card["code_required"] is True and card["code_unlocked"] is False
    assert "code" not in card or "SPADE" not in str(card)
    res = team.post("/api/card/S3/start")
    assert res.status_code == 400
    assert "access code" in res.get_json()["error"].lower()
    # Card page is reachable for code entry but dossier/app link stay hidden.
    page = team.get("/card/S3")
    assert page.status_code == 200
    assert b"Open challenge app" not in page.data

    # Wrong code rejected; correct code (case-insensitive) unlocks once.
    assert team.post("/api/card/S3/unlock", json={"code": "NOPE"}).status_code == 400
    res = team.post("/api/card/S3/unlock", json={"code": row["code"].lower()})
    assert res.status_code == 200
    assert res.get_json()["result"]["result"] == "unlocked"
    card, _ = card_state(team, "S3")
    assert card["status"] == "available"
    assert card["code_unlocked"] is True
    assert team.post("/api/card/S3/start").status_code == 200
    assert b"Open challenge app" in team.get("/card/S3").data

    # Edit changes the code for teams that have not unlocked yet.
    assert admin.post("/admin/codes/S3/edit", data={"code": "  new-code  "}).status_code == 302
    card, _ = card_state(other, "S3")
    assert card["status"] == "code_locked"
    assert other.post("/api/card/S3/unlock", json={"code": row["code"]}).status_code == 400
    assert other.post("/api/card/S3/unlock", json={"code": "NEW-CODE"}).status_code == 200
    # Already-unlocked team keeps access after an edit.
    card, _ = card_state(team, "S3")
    assert card["status"] == "active"

    # Hide removes the level from team state and blocks direct access.
    assert admin.post("/admin/codes/S3/hide").status_code == 302
    state = team.get("/api/state").get_json()
    assert all(c["id"] != "S3" for c in state["cards"])
    assert team.get("/card/S3").status_code == 404
    res = other.post("/api/card/S3/start")
    assert res.status_code == 400
    assert "hidden" in res.get_json()["error"].lower()
    # Admin page still lists the hidden level.
    admin_page = admin.get("/admin/")
    assert b"Level access codes" in admin_page.data

    # Reset clears code, hidden state and unlocks -> level back to normal/open.
    assert admin.post("/admin/codes/S3/reset").status_code == 302
    card, _ = card_state(other, "S3")
    assert card["status"] == "available"
    assert card["code_required"] is False
    assert other.get("/card/S3").status_code == 200
    db = _db(app)
    assert db.execute("SELECT 1 FROM level_codes WHERE card_id='S3'").fetchone() is None
    assert db.execute("SELECT 1 FROM level_unlocks WHERE card_id='S3'").fetchone() is None
    db.close()


def test_code_unlocked_level_opens_during_upcoming_phase(app):
    make_team(app, "Early")
    make_team(app, "Late")
    start = start_event(app)
    # Still in Welcome (minute 0); Phase 1 (number cards) has not started.
    early = login_client(app, "Early")
    late = login_client(app, "Late")

    admin = app.test_client()
    assert admin.post("/admin/login", data={"password": ADMIN_PASSWORD}).status_code == 302
    assert admin.post("/admin/codes/S3/release", data={"code": "EARLY-1"}).status_code == 302

    # Without the code, an upcoming card stays closed.
    card, _ = card_state(late, "S3")
    assert card["status"] == "code_locked"
    card, data = card_state(early, "S3")
    assert card["status"] == "code_locked"

    # Entering the code makes the upcoming card playable right away.
    res = early.post("/api/card/S3/unlock", json={"code": "early-1"})
    assert res.status_code == 200
    assert res.get_json()["result"]["result"] == "unlocked"
    card, data = card_state(early, "S3")
    assert card["status"] == "available"
    assert card["phase_status"] == "upcoming"
    assert card["code_unlocked"] is True
    assert "Open challenge app" in early.get("/card/S3").get_data(as_text=True)
    res = early.post("/api/card/S3/start")
    assert res.status_code == 200
    card, data = card_state(early, "S3")
    assert card["status"] == "active"

    # A card without its code is unaffected and remains gated by the phase.
    card, _ = card_state(late, "S9")
    assert card["status"] == "upcoming"

    # Once the phase has ended, even a code-unlocked card is closed.
    assert admin.post("/admin/codes/C9/release", data={"code": "C9-EARLY"}).status_code == 302
    jump_to(app, start, 100)  # Phase 2: Phase 1 number cards ended.
    res = late.post("/api/card/C9/unlock", json={"code": "C9-EARLY"})
    assert res.status_code == 200
    card, _ = card_state(late, "C9")
    assert card["phase_status"] == "ended"
    assert card["status"] == "closed"
    res = late.post("/api/card/C9/start")
    assert res.status_code == 400
    assert "not open" in res.get_json()["error"].lower()


def test_timed_round_code_release_and_entry(app):
    make_team(app, "Timed")
    start = start_event(app)
    jump_to(app, start, 16)
    team = login_client(app, "Timed")

    admin = app.test_client()
    assert admin.post("/admin/login", data={"password": ADMIN_PASSWORD}).status_code == 302
    # Schedule S3 code release for event minute 30.
    res = admin.post(
        "/admin/codes/S3/release",
        data={"code": "round-one", "release_min": "30"},
    )
    assert res.status_code == 302
    db = _db(app)
    row = db.execute(
        "SELECT code, state, release_at FROM level_codes WHERE card_id='S3'"
    ).fetchone()
    db.close()
    assert row["code"] == "ROUND-ONE" and row["state"] == "released"
    assert row["release_at"] == pytest.approx(start + 30 * 60, abs=0.01)

    # Before release time: scheduled, no code handed out, cannot unlock or start.
    card, _ = card_state(team, "S3")
    assert card["status"] == "code_scheduled"
    assert card["code_scheduled"] is True
    assert card["code_required"] is False
    assert card["access_code"] is None
    assert card["code_release_at"] == pytest.approx(start + 30 * 60, abs=0.01)
    res = team.post("/api/card/S3/start")
    assert res.status_code == 400
    assert "not released yet" in res.get_json()["error"].lower()
    res = team.post("/api/card/S3/unlock", json={"code": "ROUND-ONE"})
    assert res.status_code == 400
    assert "not released yet" in res.get_json()["error"].lower()
    page = team.get("/card/S3")
    assert page.status_code == 200
    assert b"Open challenge app" not in page.data
    assert b"scheduled" in admin.get("/admin/").data

    # Still scheduled just before the time.
    jump_to(app, start, 29)
    card, _ = card_state(team, "S3")
    assert card["status"] == "code_scheduled"
    assert card["access_code"] is None

    # At the scheduled time the code is handed to the team and must be entered.
    jump_to(app, start, 30)
    card, data = card_state(team, "S3")
    assert card["status"] == "code_locked"
    assert card["code_required"] is True
    assert card["access_code"] == "ROUND-ONE"
    assert card["code_release_at"] is None
    assert team.post("/api/card/S3/unlock", json={"code": "NOPE"}).status_code == 400
    res = team.post("/api/card/S3/unlock", json={"code": "round-one"})
    assert res.status_code == 200
    card, data = card_state(team, "S3")
    assert card["status"] == "available"
    assert card["code_unlocked"] is True
    # Entering the code opens the level; the team can now start the challenge.
    assert team.post("/api/card/S3/start").status_code == 200
    card, data = card_state(team, "S3")
    assert card["status"] == "active"
    assert data["team"]["visa_running"] is True


def test_ranking_tie_breakers(app):
    ids = {}
    for name in ("A", "B", "C"):
        ids[name] = make_team(app, name)
    db = _db(app)
    # Same points for all (S3 = 30).
    _insert_won(db, ids["A"], "S3", 1000.0)   # earlier last submit
    _insert_won(db, ids["B"], "S3", 900.0)
    _insert_won(db, ids["C"], "S3", 1100.0)
    # A and C get +10 visa; B gets none.
    db.execute(
        "INSERT INTO ledger(team_id, delta_min, reason, created_at) VALUES(?, 10, 'test', 0)",
        (ids["A"],),
    )
    db.execute(
        "INSERT INTO ledger(team_id, delta_min, reason, created_at) VALUES(?, 10, 'test', 0)",
        (ids["C"],),
    )
    db.commit()
    ranking = game.compute_ranking(db)
    db.close()
    names = [r["name"] for r in ranking]
    assert names == ["A", "C", "B"]
    assert all(r["points"] == 30 for r in ranking)


def test_phase_overlap_and_duration_values():
    assert EVENT["duration_min"] == 180
    assert EVENT["visa_initial_min"] == 90
    p = {x["key"]: x for x in EVENT["phases"]}
    assert (p["welcome"]["start_min"], p["welcome"]["end_min"]) == (0, 15)
    assert (p["phase1"]["start_min"], p["phase1"]["end_min"]) == (15, 90)
    assert (p["phase2"]["start_min"], p["phase2"]["end_min"]) == (90, 150)
    assert (p["phase3"]["start_min"], p["phase3"]["end_min"]) == (150, 170)
    assert (p["results"]["start_min"], p["results"]["end_min"]) == (170, 180)

