"""Core game rules: schedule, visa, card attempts, unlocks, scoring, Joker."""
import hmac
import json
import secrets
import sqlite3
import time
from urllib.parse import quote

from werkzeug.security import generate_password_hash

from challenges import flags as F
from config import (
    CHALLENGE_APPS,
    EVENT,
    points_for,
    visa_gain_minutes,
    visa_loss_minutes,
)
from app.cards import CARD_BY_ID, CARDS
from app.db import state_get, state_set

PHASES = EVENT["phases"]
PHASE_BY_KEY = {p["key"]: p for p in PHASES}
PHASE_ORDER = [p["key"] for p in PHASES]
CARD_PHASE_KIND = {"number": "phase1", "king": "phase2", "joker": "phase3"}
SUITS = ["spades", "clubs", "diamonds", "hearts"]
PLAY_END_MIN = PHASE_BY_KEY["phase3"]["end_min"]  # 170: play closes, results begin


class GameError(Exception):
    pass


# ------------------------------------------------------------------ clock
def now_game(conn) -> float:
    offset = state_get(conn, "clock_offset", 0) or 0
    return time.time() + float(offset)


def event_start(conn):
    return state_get(conn, "event_start")


def phase_bounds(start: float, key: str):
    p = PHASE_BY_KEY[key]
    return start + p["start_min"] * 60.0, start + p["end_min"] * 60.0


def joker_twist_at(conn):
    start = event_start(conn)
    if start is None:
        return None
    p3s, p3e = phase_bounds(start, "phase3")
    return p3s + (p3e - p3s) * EVENT["joker_twist_fraction"]


# --------------------------------------------------------------- schedule
def event_snapshot(conn, now: float) -> dict:
    start = event_start(conn)
    duration = EVENT["duration_min"] * 60.0
    snap = {
        "state": "not_started",
        "start_at": None,
        "end_at": None,
        "duration_min": EVENT["duration_min"],
        "elapsed_sec": None,
        "now": now,
        "phase": None,
        "phases": [],
        "next_phase": None,
        "visa_start_at": None,
        "visa_started": False,
        "joker_twist_at": None,
        "joker_twist_revealed": False,
    }
    if start is None:
        return snap

    end_at = start + duration
    if now < start:
        snap["state"] = "upcoming"
    elif now >= end_at:
        snap["state"] = "ended"
    else:
        snap["state"] = "running"
    snap["start_at"] = start
    snap["end_at"] = end_at
    snap["elapsed_sec"] = now - start

    visa_start = start + PHASE_BY_KEY["phase1"]["start_min"] * 60.0
    snap["visa_start_at"] = visa_start
    snap["visa_started"] = now >= visa_start

    twist = joker_twist_at(conn)
    snap["joker_twist_at"] = twist
    snap["joker_twist_revealed"] = bool(twist is not None and now >= twist)

    current = None
    next_phase = None
    for key in PHASE_ORDER:
        p = PHASE_BY_KEY[key]
        ps, pe = phase_bounds(start, key)
        if now < ps:
            status = "upcoming"
            if next_phase is None:
                next_phase = {"key": key, "name": p["name"], "start_at": ps, "starts_in": ps - now}
        elif now >= pe:
            status = "ended"
        else:
            status = "open"
            current = {
                "key": key,
                "name": p["name"],
                "start_at": ps,
                "end_at": pe,
                "remaining_sec": pe - now,
                "elapsed_sec": now - ps,
            }
        snap["phases"].append({
            "key": key,
            "name": p["name"],
            "start_min": p["start_min"],
            "end_min": p["end_min"],
            "start_at": ps,
            "end_at": pe,
            "status": status,
        })
    snap["phase"] = current
    snap["next_phase"] = next_phase
    return snap


def phase_is_open(conn, phase_key: str, now: float) -> bool:
    start = event_start(conn)
    if start is None:
        return False
    ps, pe = phase_bounds(start, phase_key)
    return ps <= now < pe


# -------------------------------------------------------------------- visa
def visa_in_level_minutes(conn, team_id: int, now: float, as_of=None) -> float:
    """Minutes the team spent inside an active level (visa clock runs only then)."""
    t = as_of if as_of is not None else now
    rows = conn.execute(
        "SELECT status, started_at, deadline_at, finished_at FROM attempts "
        "WHERE team_id=? AND started_at <= ?",
        (team_id, t),
    ).fetchall()
    seconds = 0.0
    for row in rows:
        started = float(row["started_at"])
        end = min(float(row["deadline_at"]), t)
        finished = row["finished_at"]
        if row["status"] != "active" and finished is not None and finished <= t:
            end = min(end, float(finished))
        if end > started:
            seconds += end - started
    return seconds / 60.0


def visa_raw_minutes(conn, team_id: int, now: float, as_of=None) -> float:
    """Visa time = initial + ledger changes - time spent inside levels.

    The global event clock always runs, but the visa clock is frozen outside a
    level and only ticks while the team has an active attempt.
    """
    start = event_start(conn)
    initial = float(EVENT["visa_initial_min"])
    q = "SELECT COALESCE(SUM(delta_min), 0) FROM ledger WHERE team_id=?"
    params = [team_id]
    if as_of is not None:
        q += " AND created_at <= ?"
        params.append(as_of)
    delta = conn.execute(q, params).fetchone()[0]
    if start is None:
        return initial + delta
    t = as_of if as_of is not None else now
    elapsed = visa_in_level_minutes(conn, team_id, now, as_of=t)
    return initial + delta - elapsed


# ------------------------------------------------------------- level codes
def _normalize_code(code) -> str:
    return str(code or "").strip().upper()


def _validate_code(code) -> str:
    code = _normalize_code(code)
    if not code:
        raise GameError("Access code cannot be empty.")
    if len(code) > 64:
        raise GameError("Access code is too long.")
    if any(ch.isspace() for ch in code):
        raise GameError("Access code cannot contain spaces.")
    return code


def generate_level_code(card_id: str) -> str:
    return f"{card_id}-{secrets.token_hex(2).upper()}"


def get_level_code_row(conn, card_id: str):
    return conn.execute(
        "SELECT * FROM level_codes WHERE card_id=?", (card_id,)
    ).fetchone()


def all_level_codes(conn) -> dict:
    return {
        row["card_id"]: row
        for row in conn.execute("SELECT * FROM level_codes").fetchall()
    }


def level_is_hidden(conn, card_id: str) -> bool:
    row = get_level_code_row(conn, card_id)
    return bool(row is not None and row["state"] == "hidden")


def level_code_scheduled(conn, card_id: str, now=None) -> bool:
    row = get_level_code_row(conn, card_id)
    if row is None or row["state"] != "released" or not row["code"]:
        return False
    now = now_game(conn) if now is None else now
    return row["release_at"] is not None and float(row["release_at"]) > now


def level_code_required(conn, card_id: str, now=None) -> bool:
    row = get_level_code_row(conn, card_id)
    if row is None or row["state"] != "released" or not row["code"]:
        return False
    now = now_game(conn) if now is None else now
    return row["release_at"] is None or float(row["release_at"]) <= now


def team_level_unlocked(conn, team_id: int, card_id: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM level_unlocks WHERE team_id=? AND card_id=?",
        (team_id, card_id),
    ).fetchone()
    return row is not None


def release_level_code(conn, card_id: str, code=None, release_min=None, now=None) -> str:
    if card_id not in CARD_BY_ID:
        raise GameError("Unknown card.")
    now = now_game(conn) if now is None else now
    row = get_level_code_row(conn, card_id)
    existing = row["code"] if row is not None else None
    if code is None or not str(code).strip():
        code = existing or generate_level_code(card_id)
    code = _validate_code(code)
    release_at = None
    if release_min is not None:
        try:
            minutes = float(release_min)
        except (TypeError, ValueError):
            minutes = 0.0
        if minutes > 0:
            start = event_start(conn)
            release_at = (start + minutes * 60.0) if start is not None else (now + minutes * 60.0)
    conn.execute(
        "INSERT INTO level_codes(card_id, code, state, release_at, updated_at) "
        "VALUES(?, ?, 'released', ?, ?) "
        "ON CONFLICT(card_id) DO UPDATE SET "
        "code=excluded.code, state='released', release_at=excluded.release_at, "
        "updated_at=excluded.updated_at",
        (card_id, code, release_at, now),
    )
    if existing != code:
        conn.execute("DELETE FROM level_unlocks WHERE card_id=?", (card_id,))
    conn.commit()
    return code


def edit_level_code(conn, card_id: str, code, now=None) -> str:
    if card_id not in CARD_BY_ID:
        raise GameError("Unknown card.")
    row = get_level_code_row(conn, card_id)
    if row is None:
        raise GameError("No access code is set for this level.")
    code = _validate_code(code)
    now = now_game(conn) if now is None else now
    conn.execute(
        "UPDATE level_codes SET code=?, updated_at=? WHERE card_id=?",
        (code, now, card_id),
    )
    conn.commit()
    return code


def hide_level(conn, card_id: str, now=None) -> None:
    if card_id not in CARD_BY_ID:
        raise GameError("Unknown card.")
    now = now_game(conn) if now is None else now
    row = get_level_code_row(conn, card_id)
    if row is None:
        conn.execute(
            "INSERT INTO level_codes(card_id, code, state, updated_at) "
            "VALUES(?, '', 'hidden', ?)",
            (card_id, now),
        )
    else:
        conn.execute(
            "UPDATE level_codes SET state='hidden', updated_at=? WHERE card_id=?",
            (now, card_id),
        )
    conn.commit()


def reset_level_code(conn, card_id: str) -> None:
    if card_id not in CARD_BY_ID:
        raise GameError("Unknown card.")
    conn.execute("DELETE FROM level_codes WHERE card_id=?", (card_id,))
    conn.execute("DELETE FROM level_unlocks WHERE card_id=?", (card_id,))
    conn.commit()


def unlock_level(conn, team_row, card_id: str, code, now: float) -> None:
    card = CARD_BY_ID.get(card_id)
    if card is None:
        raise GameError("Unknown card.")
    row = get_level_code_row(conn, card_id)
    if row is not None and row["state"] == "hidden":
        raise GameError("This level is hidden.")
    if row is None or row["state"] != "released" or not row["code"]:
        raise GameError("This level does not need an access code.")
    if row["release_at"] is not None and float(row["release_at"]) > now:
        raise GameError("This level's access code is not released yet.")
    submitted = _normalize_code(code)
    if not submitted:
        raise GameError("Enter the access code.")
    if not hmac.compare_digest(submitted, row["code"]):
        raise GameError("Wrong access code.")
    conn.execute(
        "INSERT OR IGNORE INTO level_unlocks(team_id, card_id, unlocked_at) "
        "VALUES(?, ?, ?)",
        (team_row["id"], card_id, now),
    )
    conn.commit()


def team_points(conn, team_id: int, as_of=None) -> int:
    q = "SELECT card_id FROM attempts WHERE team_id=? AND status='won'"
    params = [team_id]
    if as_of is not None:
        q += " AND finished_at <= ?"
        params.append(as_of)
    rows = conn.execute(q, params).fetchall()
    return sum(points_for(CARD_BY_ID[r["card_id"]]["value"]) for r in rows)


KING_REQUIRED_CARDS = 3


def cleared_suit_count(conn, team_id: int, suit: str) -> int:
    rows = conn.execute(
        "SELECT card_id FROM attempts WHERE team_id=? AND status='won'", (team_id,)
    ).fetchall()
    return sum(
        1
        for r in rows
        if CARD_BY_ID[r["card_id"]]["suit"] == suit
        and CARD_BY_ID[r["card_id"]]["kind"] == "number"
    )


def cleared_number_count(conn, team_id: int) -> int:
    """Number cards the team has cleared, regardless of suit or rank."""
    rows = conn.execute(
        "SELECT card_id FROM attempts WHERE team_id=? AND status='won'", (team_id,)
    ).fetchall()
    return sum(
        1 for r in rows if CARD_BY_ID[r["card_id"]]["kind"] == "number"
    )


def king_unlocked(conn, team_id: int) -> bool:
    return cleared_number_count(conn, team_id) >= KING_REQUIRED_CARDS


# ------------------------------------------------------------- attempts
def resolve_timeouts(conn, now: float) -> None:
    rows = conn.execute(
        "SELECT * FROM attempts WHERE status='active' AND deadline_at <= ?", (now,)
    ).fetchall()
    for row in rows:
        apply_result(conn, row, won=False, at_time=row["deadline_at"], reason="timeout")
    if rows:
        conn.commit()


def apply_result(conn, attempt, won: bool, at_time=None, reason=None) -> bool:
    if at_time is None:
        at_time = now_game(conn)
    card = CARD_BY_ID[attempt["card_id"]]
    value = card["value"]
    if won:
        status = "won"
        delta = visa_gain_minutes(value)
    else:
        status = "failed"
        delta = -visa_loss_minutes(value)
    cur = conn.execute(
        "UPDATE attempts SET status=?, finished_at=? WHERE id=? AND status='active'",
        (status, at_time, attempt["id"]),
    )
    if cur.rowcount == 0:
        return False
    conn.execute(
        "INSERT INTO ledger(team_id, delta_min, reason, card_id, created_at) "
        "VALUES(?, ?, ?, ?, ?)",
        (attempt["team_id"], delta, reason or status, attempt["card_id"], at_time),
    )
    conn.commit()
    return True


def start_card(conn, team_row, card_id: str, now: float):
    resolve_timeouts(conn, now)
    team_id = team_row["id"]
    card = CARD_BY_ID.get(card_id)
    if card is None:
        raise GameError("Unknown card.")

    if level_is_hidden(conn, card_id):
        raise GameError("This level is hidden.")

    card_phase = CARD_PHASE_KIND[card["kind"]]
    if not phase_is_open(conn, card_phase, now):
        # A level opened early with its access code is playable before its
        # scheduled phase starts. Ended phases still close the card.
        early_code_open = False
        start_time = event_start(conn)
        if start_time is not None:
            ps, _ = phase_bounds(start_time, card_phase)
            early_code_open = (
                now < ps
                and level_code_required(conn, card_id, now)
                and team_level_unlocked(conn, team_id, card_id)
            )
        if not early_code_open:
            raise GameError("This phase is not open.")

    existing = conn.execute(
        "SELECT id FROM attempts WHERE team_id=? AND card_id=?", (team_id, card_id)
    ).fetchone()
    if existing:
        raise GameError("Your team already attempted this card.")

    active = conn.execute(
        "SELECT id FROM attempts WHERE team_id=? AND status='active'", (team_id,)
    ).fetchone()
    if active:
        raise GameError("Finish your current card first.")

    if level_code_scheduled(conn, card_id, now):
        raise GameError("Locked: this level's access code is not released yet.")
    if level_code_required(conn, card_id, now) and not team_level_unlocked(conn, team_id, card_id):
        raise GameError("Locked: enter the level access code first.")

    if card["kind"] == "king" and not king_unlocked(conn, team_id):
        raise GameError("Locked: clear any 3 number cards first.")

    if card["kind"] == "joker":
        snap = ensure_joker_snapshot(conn, now)
        if not snap or team_id not in snap["team_ids"]:
            raise GameError("Locked: only the top 5 teams at the start of Phase 3 may enter.")

    if EVENT["visa_zero_mode"] == "hard" and visa_raw_minutes(conn, team_id, now) <= 0:
        raise GameError("Your visa hit 0. You are out of the main game.")

    start = event_start(conn)
    play_end = start + PLAY_END_MIN * 60.0
    deadline = min(now + card["time_limit_min"] * 60.0, play_end)
    meta = '{"stage1_solved": false}' if card["kind"] == "joker" else "{}"
    cur = conn.execute(
        "INSERT INTO attempts(team_id, card_id, status, started_at, deadline_at, meta) "
        "VALUES(?, ?, 'active', ?, ?, ?)",
        (team_id, card_id, now, deadline, meta),
    )
    conn.commit()
    return conn.execute("SELECT * FROM attempts WHERE id=?", (cur.lastrowid,)).fetchone()


def abandon_card(conn, team_row, card_id: str, now: float):
    resolve_timeouts(conn, now)
    attempt = conn.execute(
        "SELECT * FROM attempts WHERE team_id=? AND card_id=? AND status='active'",
        (team_row["id"], card_id),
    ).fetchone()
    if attempt is None:
        raise GameError("No active attempt for this card.")
    apply_result(conn, attempt, won=False, at_time=now, reason="abandoned")


def submit_flag(conn, team_row, card_id: str, flag: str, now: float) -> dict:
    resolve_timeouts(conn, now)
    card = CARD_BY_ID.get(card_id)
    if card is None:
        raise GameError("Unknown card.")
    attempt = conn.execute(
        "SELECT * FROM attempts WHERE team_id=? AND card_id=?", (team_row["id"], card_id)
    ).fetchone()
    if attempt is None or attempt["status"] != "active":
        raise GameError("No active attempt for this card.")
    if attempt["deadline_at"] <= now:
        resolve_timeouts(conn, now)
        raise GameError("Time is up for this card.")
    if card.get("gm_mode"):
        raise GameError("This card is resolved by the organizer.")
    flag = (flag or "").strip()
    if not flag:
        raise GameError("Enter a flag.")

    if card["kind"] == "joker":
        return _submit_joker(conn, attempt, card, flag, now)

    expected = F.FLAGS.get(card_id)
    if expected and flag == expected:
        apply_result(conn, attempt, won=True, at_time=now, reason="solved")
        value = card["value"]
        return {
            "result": "won",
            "message": f"Correct! +{points_for(value)} points, +{visa_gain_minutes(value)} min visa.",
        }
    if EVENT["wrong_answer_fails"]:
        apply_result(conn, attempt, won=False, at_time=now, reason="wrong flag")
        return {
            "result": "failed",
            "message": "Wrong flag. Card failed, visa time deducted.",
        }
    conn.execute(
        "UPDATE attempts SET wrong_tries = wrong_tries + 1 WHERE id=?", (attempt["id"],)
    )
    conn.commit()
    return {"result": "wrong", "message": "Wrong flag. Try again before the timer runs out."}


def _submit_joker(conn, attempt, card, flag: str, now: float) -> dict:
    twist = joker_twist_at(conn)
    meta = json.loads(attempt["meta"] or "{}")
    stage2_ready = twist is not None and now >= twist

    if flag == F.FLAGS["JK_S1"]:
        meta["stage1_solved"] = True
        conn.execute(
            "UPDATE attempts SET meta=? WHERE id=?", (json.dumps(meta), attempt["id"])
        )
        conn.commit()
        return {
            "result": "stage1_ok",
            "message": "Stage 1 key accepted.",
        }
    if flag == F.FLAGS["JK_S2"]:
        if not stage2_ready:
            return {
                "result": "wait",
                "message": "Rules are not final yet. Final answer submissions open at the halfway mark.",
            }
        apply_result(conn, attempt, won=True, at_time=now, reason="joker solved")
        return {
            "result": "won",
            "message": "Joker solved! +150 points, +30 min visa.",
        }
    if not stage2_ready:
        return {
            "result": "wrong_stage1",
            "message": "Incorrect. Stage 1 is not final; check your Base64 decode.",
        }
    if EVENT["wrong_answer_fails"]:
        apply_result(conn, attempt, won=False, at_time=now, reason="wrong flag")
        return {"result": "failed", "message": "Wrong flag. The Joker card failed."}
    conn.execute(
        "UPDATE attempts SET wrong_tries = wrong_tries + 1 WHERE id=?", (attempt["id"],)
    )
    conn.commit()
    return {"result": "wrong", "message": "Wrong flag. Try again."}


def admin_resolve_attempt(conn, attempt_id: int, action: str, now: float):
    resolve_timeouts(conn, now)
    row = conn.execute("SELECT * FROM attempts WHERE id=?", (attempt_id,)).fetchone()
    if row is None:
        raise GameError("Attempt not found.")
    if row["status"] != "active":
        raise GameError("Attempt is already resolved.")
    if action == "win":
        apply_result(conn, row, won=True, at_time=now, reason="organizer win")
    elif action == "fail":
        apply_result(conn, row, won=False, at_time=now, reason="organizer fail")
    else:
        raise GameError("Unknown action.")


# ------------------------------------------------------------- ranking
def compute_ranking(conn, as_of=None) -> list:
    now = as_of if as_of is not None else now_game(conn)
    teams = conn.execute("SELECT id, name FROM teams ORDER BY id").fetchall()
    rows = []
    for team in teams:
        team_id = team["id"]
        pts = team_points(conn, team_id, as_of=as_of)
        visa = visa_raw_minutes(conn, team_id, now, as_of=as_of)
        q = "SELECT MAX(finished_at) FROM attempts WHERE team_id=? AND finished_at IS NOT NULL"
        params = [team_id]
        if as_of is not None:
            q += " AND finished_at <= ?"
            params.append(as_of)
        last = conn.execute(q, params).fetchone()[0]
        rows.append({
            "team_id": team_id,
            "name": team["name"],
            "points": pts,
            "visa_raw_min": visa,
            "visa_display_min": max(0.0, visa),
            "last_submit_at": last or 0.0,
        })
    rows.sort(key=lambda r: (-r["points"], -r["visa_raw_min"], r["last_submit_at"]))
    for i, row in enumerate(rows, 1):
        row["rank"] = i
    return rows


def ensure_joker_snapshot(conn, now: float):
    snap = state_get(conn, "joker_finalists")
    if snap is not None:
        return snap
    start = event_start(conn)
    if start is None:
        return None
    p3s, _ = phase_bounds(start, "phase3")
    if now < p3s:
        return None
    resolve_timeouts(conn, now)
    ranking = compute_ranking(conn, as_of=p3s)
    finalists = [r["team_id"] for r in ranking[: EVENT["joker_top_n"]]]
    snap = {"at": p3s, "team_ids": finalists}
    state_set(conn, "joker_finalists", snap)
    conn.commit()
    return snap


# ----------------------------------------------------------- team state
def _attempt_public(att, now: float) -> dict:
    return {
        "id": att["id"],
        "status": att["status"],
        "started_at": att["started_at"],
        "deadline_at": att["deadline_at"],
        "finished_at": att["finished_at"],
        "remaining_sec": max(0.0, att["deadline_at"] - now) if att["status"] == "active" else 0.0,
        "wrong_tries": att["wrong_tries"],
        "meta": json.loads(att["meta"] or "{}"),
    }


def _app_url(card, team_name: str):
    if not card.get("app"):
        return None
    base = CHALLENGE_APPS[card["app"]]["url"]
    return f"{base}/?team={quote(team_name)}"


def team_state(conn, team_row, now: float) -> dict:
    resolve_timeouts(conn, now)
    team_id = team_row["id"]
    name = team_row["name"]
    event = event_snapshot(conn, now)
    snap = ensure_joker_snapshot(conn, now)
    finalist_ids = set(snap["team_ids"]) if snap else set()

    attempts = {
        r["card_id"]: r
        for r in conn.execute("SELECT * FROM attempts WHERE team_id=?", (team_id,)).fetchall()
    }
    active_row = None
    for r in attempts.values():
        if r["status"] == "active":
            active_row = r
            break

    points = team_points(conn, team_id)
    visa_raw_v = visa_raw_minutes(conn, team_id, now)
    eliminated = EVENT["visa_zero_mode"] == "hard" and visa_raw_v <= 0
    cleared = {suit: cleared_suit_count(conn, team_id, suit) for suit in SUITS}
    cleared_number_cards = cleared_number_count(conn, team_id)
    code_rows = all_level_codes(conn)
    unlocked_cards = {
        r["card_id"]
        for r in conn.execute(
            "SELECT card_id FROM level_unlocks WHERE team_id=?", (team_id,)
        ).fetchall()
    }

    cards_out = []
    for card in CARDS:
        # The Joker level is hidden from teams until they qualify as finalists
        # at the start of Phase 3.
        if card["kind"] == "joker" and team_id not in finalist_ids:
            continue
        # Organizer-hidden levels are not shown to teams at all.
        code_row = code_rows.get(card["id"])
        if code_row is not None and code_row["state"] == "hidden":
            continue
        att = attempts.get(card["id"])
        card_phase = CARD_PHASE_KIND[card["kind"]]
        phase_status = "not_started"
        if event["start_at"] is not None:
            ps, pe = phase_bounds(event["start_at"], card_phase)
            if now < ps:
                phase_status = "upcoming"
            elif now >= pe:
                phase_status = "ended"
            else:
                phase_status = "open"

        code_scheduled = bool(
            code_row is not None
            and code_row["state"] == "released"
            and code_row["code"]
            and code_row["release_at"] is not None
            and float(code_row["release_at"]) > now
        )
        code_required = bool(
            code_row is not None
            and code_row["state"] == "released"
            and code_row["code"]
            and not code_scheduled
        )
        code_unlocked = (not code_required) or card["id"] in unlocked_cards
        code_locked = code_required and not code_unlocked
        code_release_at = code_row["release_at"] if code_scheduled else None

        unlocked = True
        lock_reason = None
        if card["kind"] == "king" and cleared_number_cards < KING_REQUIRED_CARDS:
            unlocked = False
            lock_reason = "Clear any 3 number cards first"
        if card["kind"] == "joker" and team_id not in finalist_ids:
            unlocked = False
            lock_reason = "Top 5 teams only"

        if att is not None:
            status = att["status"]
        elif active_row is not None:
            status = "busy"
        elif code_scheduled:
            status = "code_scheduled"
            lock_reason = "Access code releases at the round time"
        elif code_locked:
            status = "code_locked"
            lock_reason = "Enter the level access code"
        elif not unlocked:
            status = "locked"
        elif phase_status != "open" and not (
            phase_status == "upcoming" and code_required and code_unlocked
        ):
            status = "closed" if phase_status == "ended" else "upcoming"
        elif eliminated:
            status = "eliminated"
        else:
            status = "available"

        item = {
            "id": card["id"],
            "suit": card["suit"],
            "rank": card["rank"],
            "kind": card["kind"],
            "value": card["value"],
            "title": card["title"],
            "summary": card["summary"],
            "phase_key": card_phase,
            "phase_status": phase_status,
            "time_limit_min": card["time_limit_min"],
            "optional": card.get("optional", False),
            "gm_mode": card.get("gm_mode", False),
            "files": card.get("files", []),
            "app_url": _app_url(card, name),
            "code_required": code_required,
            "code_unlocked": code_unlocked,
            "code_scheduled": code_scheduled,
            "code_release_at": code_release_at,
            # The code is handed to teams only once its scheduled release time arrives.
            "access_code": (
                code_row["code"] if code_required and code_row is not None else None
            ),
            "status": status,
            "lock_reason": lock_reason,
        }
        if att is not None:
            item["attempt"] = _attempt_public(att, now)
        cards_out.append(item)

    active_out = None
    if active_row is not None:
        card = CARD_BY_ID[active_row["card_id"]]
        active_out = {
            "card_id": active_row["card_id"],
            "title": card["title"],
            "gm_mode": bool(card.get("gm_mode")),
            **_attempt_public(active_row, now),
        }

    joker_card = CARD_BY_ID["JK"]
    joker = {"finalist": team_id in finalist_ids}
    if team_id in finalist_ids:
        joker.update({
            "twist_at": event["joker_twist_at"],
            "twist_revealed": event["joker_twist_revealed"],
            "stage1_solved": bool(
                attempts.get("JK") and json.loads(attempts["JK"]["meta"] or "{}").get("stage1_solved")
            ),
            "stage1_prompt": joker_card["joker"]["stage1_prompt"],
            "stage1_b64": joker_card["joker"]["stage1_b64"],
            "stage2_ciphertext": joker_card["joker"]["stage2_ciphertext"],
            "stage2_prompt": joker_card["joker"]["stage2_prompt"],
        })
        if event["joker_twist_revealed"]:
            joker["twist_text"] = joker_card["joker"]["twist_text"]

    return {
        "server_time": now,
        "team": {
            "id": team_id,
            "name": name,
            "points": points,
            "visa_raw_min": visa_raw_v,
            "visa_display_min": max(0.0, visa_raw_v),
            "visa_at_zero": visa_raw_v <= 0,
            "visa_running": active_row is not None,
            "visa_in_level": active_row is not None,
            "eliminated": eliminated,
        },
        "event": event,
        "cleared": cleared,
        "cards": cards_out,
        "active_attempt": active_out,
        "joker": joker,
    }


# ---------------------------------------------------------------- admin
def create_team(conn, name: str, password: str):
    name = name.strip()
    if not name:
        raise GameError("Team name is empty.")
    try:
        cur = conn.execute(
            "INSERT INTO teams(name, password_hash, created_at) VALUES(?, ?, ?)",
            (name, generate_password_hash(password), time.time()),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        raise GameError(f"Team '{name}' already exists.")
    return cur.lastrowid


def get_team(conn, team_id: int):
    row = conn.execute("SELECT * FROM teams WHERE id=?", (team_id,)).fetchone()
    if row is None:
        raise GameError("Team not found.")
    return row


def update_team(conn, team_id: int, name: str, password: str = ""):
    """Rename a team and/or change its password. Password change logs it out."""
    team = get_team(conn, team_id)
    name = (name or "").strip()
    if not name:
        raise GameError("Team name is empty.")
    password = (password or "").strip()
    try:
        if name != team["name"]:
            conn.execute("UPDATE teams SET name=? WHERE id=?", (name, team_id))
        if password:
            conn.execute(
                "UPDATE teams SET password_hash=?, auth_version=auth_version+1 WHERE id=?",
                (generate_password_hash(password), team_id),
            )
        conn.commit()
    except sqlite3.IntegrityError:
        conn.rollback()
        raise GameError(f"Team '{name}' already exists.")
    return name


def reset_team_progress(conn, team_id: int) -> str:
    team = get_team(conn, team_id)
    conn.execute("DELETE FROM attempts WHERE team_id=?", (team_id,))
    conn.execute("DELETE FROM ledger WHERE team_id=?", (team_id,))
    conn.execute("DELETE FROM level_unlocks WHERE team_id=?", (team_id,))
    conn.commit()
    return team["name"]


def set_team_disabled(conn, team_id: int, disabled: bool):
    team = get_team(conn, team_id)
    conn.execute(
        "UPDATE teams SET disabled=?, auth_version=auth_version+1 WHERE id=?",
        (1 if disabled else 0, team_id),
    )
    conn.commit()
    return team["name"]


def force_team_logout(conn, team_id: int) -> str:
    team = get_team(conn, team_id)
    conn.execute(
        "UPDATE teams SET auth_version=auth_version+1 WHERE id=?", (team_id,)
    )
    conn.commit()
    return team["name"]


def delete_team(conn, team_id: int) -> str:
    team = get_team(conn, team_id)
    conn.execute("DELETE FROM ledger WHERE team_id=?", (team_id,))
    conn.execute("DELETE FROM attempts WHERE team_id=?", (team_id,))
    conn.execute("DELETE FROM level_unlocks WHERE team_id=?", (team_id,))
    conn.execute("DELETE FROM teams WHERE id=?", (team_id,))
    conn.commit()
    return team["name"]


def reset_event(conn) -> None:
    conn.execute("DELETE FROM attempts")
    conn.execute("DELETE FROM ledger")
    conn.execute("DELETE FROM state")
    conn.execute("DELETE FROM level_unlocks")
    conn.commit()
