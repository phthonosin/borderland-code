"""HTTP routes: team login, dashboard, card actions, scoreboard, admin."""
import hmac
import json
import os

from flask import (
    Blueprint,
    abort,
    current_app,
    flash,
    jsonify,
    redirect,
    render_template,
    request,
    send_from_directory,
    session,
    url_for,
)

from challenges import flags as F
from config import ADMIN_PASSWORD, CHALLENGE_APPS, ROOT_DIR
from app import game, totp
from app.cards import CARD_BY_ID, CARDS, SUIT_ORDER, SUIT_SYMBOL
from app.db import get_db, state_get, state_set
from werkzeug.security import check_password_hash

bp = Blueprint("main", __name__)
admin_bp = Blueprint("admin", __name__)


# ----------------------------------------------------------------- auth
def _current_team():
    tid = session.get("team_id")
    if not tid:
        return None
    db = get_db()
    row = db.execute("SELECT * FROM teams WHERE id=?", (tid,)).fetchone()
    if (
        row is None
        or row["disabled"]
        or session.get("team_auth") != row["auth_version"]
    ):
        session.pop("team_id", None)
        session.pop("team_auth", None)
        return None
    return row


def _is_admin() -> bool:
    return session.get("admin") is True


def _admin_password() -> str:
    return current_app.config.get("ADMIN_PASSWORD", ADMIN_PASSWORD)


def _admin_totp_secret() -> str:
    return (current_app.config.get("ADMIN_TOTP_SECRET") or "").strip()


def _admin_notices():
    notices = []
    if _admin_password() == "borderland-admin":
        notices.append(
            "ADMIN_PASSWORD is still the default. Set the ADMIN_PASSWORD env var before the event."
        )
    if not _admin_totp_secret():
        notices.append(
            "TOTP is not configured. Destructive actions will ask for the admin password "
            "instead of an authenticator code. Set ADMIN_TOTP_SECRET (see "
            "scripts/setup_admin_totp.py)."
        )
    return notices


@admin_bp.context_processor
def _inject_admin_notices():
    return {"admin_notices": _admin_notices() if _is_admin() else []}


def _safe_admin_next():
    nxt = (request.form.get("next") or "").strip()
    if nxt.startswith("/admin") and "//" not in nxt and "\\" not in nxt:
        return nxt
    return url_for("admin.index")


# ----------------------------------------------------------- team pages
@bp.route("/")
def index():
    if session.get("team_id"):
        return redirect(url_for("main.dashboard"))
    return redirect(url_for("main.login"))


@bp.route("/login", methods=["GET", "POST"])
def login():
    error = None
    if request.method == "POST":
        name = request.form.get("name", "").strip()
        password = request.form.get("password", "")
        db = get_db()
        row = db.execute("SELECT * FROM teams WHERE name=?", (name,)).fetchone()
        if row and row["disabled"]:
            error = "This team account is disabled."
        elif row and check_password_hash(row["password_hash"], password):
            session.clear()
            session["team_id"] = row["id"]
            session["team_auth"] = row["auth_version"]
            return redirect(url_for("main.dashboard"))
        else:
            error = "Wrong team name or password."
    return render_template("login.html", error=error)


@bp.route("/logout", methods=["POST"])
def logout():
    session.clear()
    return redirect(url_for("main.login"))


@bp.route("/dashboard")
def dashboard():
    team = _current_team()
    if not team:
        return redirect(url_for("main.login"))
    return render_template(
        "dashboard.html",
        team=team,
        suit_order=SUIT_ORDER,
        suit_symbol=SUIT_SYMBOL,
    )


@bp.route("/card/<card_id>")
def card_page(card_id):
    team = _current_team()
    if not team:
        return redirect(url_for("main.login"))
    card = CARD_BY_ID.get(card_id)
    if card is None:
        abort(404)
    db = get_db()
    now = game.now_game(db)
    if game.level_is_hidden(db, card_id):
        abort(404)
    if card["kind"] == "joker":
        snap = game.ensure_joker_snapshot(db, now)
        if not snap or team["id"] not in snap["team_ids"]:
            abort(404)
    code_gate = game.level_code_required(db, card_id, now) or game.level_code_scheduled(
        db, card_id, now
    )
    code_locked = code_gate and not game.team_level_unlocked(db, team["id"], card_id)
    files = [] if code_locked else [
        {"path": f, "name": os.path.basename(f)} for f in card.get("files", [])
    ]
    app_url = None
    if card.get("app") and not code_locked:
        base = CHALLENGE_APPS[card["app"]]["url"]
        from urllib.parse import quote
        app_url = f"{base}/?team={quote(team['name'])}"
    return render_template(
        "card.html",
        card=card,
        files=files,
        app_url=app_url,
        code_locked=code_locked,
        team=team,
        suit_symbol=SUIT_SYMBOL.get(card["suit"], ""),
    )


@bp.route("/scoreboard")
def scoreboard():
    db = get_db()
    now = game.now_game(db)
    game.resolve_timeouts(db, now)
    ranking = game.compute_ranking(db, now)
    return render_template(
        "scoreboard.html",
        ranking=ranking,
        projector=request.args.get("projector") == "1",
    )


@bp.route("/api/scoreboard")
def api_scoreboard():
    db = get_db()
    now = game.now_game(db)
    game.resolve_timeouts(db, now)
    return jsonify({"ranking": game.compute_ranking(db, now), "server_time": now})


@bp.route("/downloads/<path:filename>")
def download(filename):
    return send_from_directory(current_app.config["DOWNLOADS_DIR"], filename, as_attachment=False)


# ------------------------------------------------------------- team API
@bp.route("/api/state")
def api_state():
    team = _current_team()
    if not team:
        return jsonify({"error": "not_logged_in"}), 401
    db = get_db()
    now = game.now_game(db)
    return jsonify(game.team_state(db, team, now))


@bp.route("/api/card/<card_id>/unlock", methods=["POST"])
def api_unlock(card_id):
    team = _current_team()
    if not team:
        return jsonify({"error": "not_logged_in"}), 401
    payload = request.get_json(silent=True) or {}
    code = payload.get("code", request.form.get("code", ""))
    db = get_db()
    now = game.now_game(db)
    try:
        game.unlock_level(db, team, card_id, code, now)
    except game.GameError as exc:
        return jsonify({"error": str(exc), "state": game.team_state(db, team, game.now_game(db))}), 400
    return jsonify({
        "result": {"result": "unlocked", "message": "Level unlocked."},
        "state": game.team_state(db, team, game.now_game(db)),
    })


@bp.route("/api/card/<card_id>/start", methods=["POST"])
def api_start(card_id):
    team = _current_team()
    if not team:
        return jsonify({"error": "not_logged_in"}), 401
    db = get_db()
    now = game.now_game(db)
    try:
        game.start_card(db, team, card_id, now)
    except game.GameError as exc:
        return jsonify({"error": str(exc), "state": game.team_state(db, team, game.now_game(db))}), 400
    return jsonify(game.team_state(db, team, game.now_game(db)))


@bp.route("/api/card/<card_id>/submit", methods=["POST"])
def api_submit(card_id):
    team = _current_team()
    if not team:
        return jsonify({"error": "not_logged_in"}), 401
    payload = request.get_json(silent=True) or {}
    flag = payload.get("flag", request.form.get("flag", ""))
    db = get_db()
    now = game.now_game(db)
    try:
        result = game.submit_flag(db, team, card_id, flag, now)
    except game.GameError as exc:
        return jsonify({"error": str(exc), "state": game.team_state(db, team, game.now_game(db))}), 400
    state = game.team_state(db, team, game.now_game(db))
    return jsonify({"result": result, "state": state})


@bp.route("/api/card/<card_id>/abandon", methods=["POST"])
def api_abandon(card_id):
    team = _current_team()
    if not team:
        return jsonify({"error": "not_logged_in"}), 401
    db = get_db()
    now = game.now_game(db)
    try:
        game.abandon_card(db, team, card_id, now)
    except game.GameError as exc:
        return jsonify({"error": str(exc), "state": game.team_state(db, team, game.now_game(db))}), 400
    return jsonify({"result": {"result": "failed", "message": "Card abandoned. Visa time deducted."},
                    "state": game.team_state(db, team, game.now_game(db))})


# ----------------------------------------------------------- admin pages
@admin_bp.route("/login", methods=["GET", "POST"])
def admin_login():
    error = None
    if request.method == "POST":
        password = request.form.get("password", "")
        if hmac.compare_digest(password, _admin_password()):
            session["admin"] = True
            return redirect(url_for("admin.index"))
        error = "Wrong admin password."
    return render_template("admin_login.html", error=error)


@admin_bp.route("/logout", methods=["POST"])
def admin_logout():
    session.pop("admin", None)
    return redirect(url_for("admin.admin_login"))


@admin_bp.route("/")
def index():
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    now = game.now_game(db)
    game.resolve_timeouts(db, now)
    ranking = game.compute_ranking(db, now)
    event = game.event_snapshot(db, now)
    teams = db.execute(
        "SELECT id, name, disabled, auth_version FROM teams ORDER BY name"
    ).fetchall()
    rows = db.execute(
        "SELECT a.*, t.name AS team_name FROM attempts a "
        "JOIN teams t ON t.id = a.team_id WHERE a.status='active' ORDER BY a.started_at"
    ).fetchall()
    active_attempts = []
    for r in rows:
        card = CARD_BY_ID.get(r["card_id"])
        active_attempts.append({
            "id": r["id"],
            "team": r["team_name"],
            "card_id": r["card_id"],
            "title": card["title"] if card else r["card_id"],
            "gm_mode": bool(card and card.get("gm_mode")),
            "remaining_sec": max(0.0, r["deadline_at"] - now),
        })
    snap = game.ensure_joker_snapshot(db, now)
    finalist_names = []
    if snap and snap["team_ids"]:
        ids = snap["team_ids"]
        q = "SELECT id, name FROM teams WHERE id IN (%s)" % ",".join("?" * len(ids))
        name_map = {r["id"]: r["name"] for r in db.execute(q, ids).fetchall()}
        finalist_names = [{"team_id": i, "name": name_map.get(i, "?")} for i in ids]
    code_rows = game.all_level_codes(db)
    level_codes = []
    for card in CARDS:
        row = code_rows.get(card["id"])
        state = row["state"] if row is not None else "normal"
        release_at = row["release_at"] if row is not None else None
        release_min = None
        if release_at is not None and event["start_at"] is not None:
            release_min = round((float(release_at) - event["start_at"]) / 60.0, 1)
        if state == "released" and release_at is not None and float(release_at) > now:
            state = "scheduled"
        level_codes.append({
            "id": card["id"],
            "title": card["title"],
            "suit": card["suit"],
            "state": state,
            "code": row["code"] if row is not None else "",
            "release_at": release_at,
            "release_min": release_min,
        })
    return render_template(
        "admin.html",
        event=event,
        teams=teams,
        ranking=ranking,
        active_attempts=active_attempts,
        finalists=finalist_names,
        level_codes=level_codes,
        clock_offset=float(state_get(db, "clock_offset", 0) or 0),
    )


# ------------------------------------------------ sensitive action confirm
def _parse_int(value):
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _describe_confirm_action(action, form):
    """Validate a pending destructive action and return (title, summary, params, error)."""
    db = get_db()
    if action == "event_reset":
        return (
            "Reset game state",
            "Delete ALL attempts, ledger entries, event start, clock offset, "
            "Joker finalist snapshot and level unlocks. Teams and level codes are kept. "
            "This cannot be undone.",
            {},
            None,
        )
    if action == "event_start":
        try:
            offset = float(form.get("offset_min") or 0)
        except ValueError:
            return (None, None, None, "Offset must be a number.")
        return (
            "Set event start",
            f"Set the event start to now minus {offset:g} minutes "
            f"(as if the event were already at minute {offset:g}). "
            "The Joker finalist snapshot will be cleared.",
            {"offset_min": offset},
            None,
        )
    if action == "clock":
        if form.get("reset"):
            return (
                "Reset rehearsal clock offset",
                "Reset the rehearsal clock offset to zero. Stored timestamps are not changed.",
                {"reset": True},
                None,
            )
        try:
            delta = float(form.get("delta_min") or 0)
        except ValueError:
            return (None, None, None, "Clock shift must be a number of minutes.")
        return (
            "Shift rehearsal clock",
            f"Shift the effective game clock by {delta:+g} minutes. "
            "Stored timestamps are not changed.",
            {"delta_min": delta},
            None,
        )
    if action == "team_delete":
        team_id = _parse_int(form.get("team_id"))
        try:
            team = game.get_team(db, team_id)
        except game.GameError:
            return (None, None, None, "Team not found.")
        return (
            "Delete team",
            f"Delete team '{team['name']}' with all its attempts, ledger entries "
            "and level unlocks. This cannot be undone.",
            {"team_id": team_id},
            None,
        )
    if action == "team_reset":
        team_id = _parse_int(form.get("team_id"))
        try:
            team = game.get_team(db, team_id)
        except game.GameError:
            return (None, None, None, "Team not found.")
        return (
            "Reset team progress",
            f"Delete all attempts, ledger entries and level unlocks for team "
            f"'{team['name']}'. The team account is kept.",
            {"team_id": team_id},
            None,
        )
    return (None, None, None, "Unknown action.")


def _execute_confirm_action(action, params):
    db = get_db()
    now = game.now_game(db)
    if action == "event_reset":
        game.reset_event(db)
        return "Game state reset. Teams and level codes kept."
    if action == "event_start":
        offset = params["offset_min"]
        state_set(db, "event_start", now - offset * 60.0)
        db.execute("DELETE FROM state WHERE key='joker_finalists'")
        db.commit()
        return f"Event start set at minute {offset:g}."
    if action == "clock":
        if params.get("reset"):
            state_set(db, "clock_offset", 0)
            db.commit()
            return "Rehearsal clock offset reset to 0."
        cur = float(state_get(db, "clock_offset", 0) or 0)
        delta = params["delta_min"]
        state_set(db, "clock_offset", cur + delta * 60.0)
        db.commit()
        return f"Clock shifted by {delta:+g} minutes."
    if action == "team_delete":
        name = game.delete_team(db, params["team_id"])
        return f"Team '{name}' deleted."
    if action == "team_reset":
        name = game.reset_team_progress(db, params["team_id"])
        return f"Progress reset for team '{name}'."
    raise game.GameError("Unknown action.")


def _verify_admin_confirmation(code):
    """Verify TOTP (with replay guard) or the admin password fallback."""
    secret = _admin_totp_secret()
    if secret:
        counter = totp.verify(secret, code)
        if counter is None:
            return False, "Invalid or expired authenticator code."
        db = get_db()
        row = db.execute(
            "SELECT value FROM admin_security WHERE key='totp_last_step'"
        ).fetchone()
        last = int(json.loads(row["value"])) if row is not None else -1
        if counter <= last:
            return False, "This code was already used. Wait for the next code."
        db.execute(
            "INSERT INTO admin_security(key, value) VALUES('totp_last_step', ?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (json.dumps(counter),),
        )
        db.commit()
        return True, ""
    if hmac.compare_digest((code or "").strip(), _admin_password()):
        return True, ""
    return False, "Incorrect admin password."


@admin_bp.route("/confirm", methods=["GET", "POST"])
def confirm_action():
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    if request.method == "GET":
        return redirect(url_for("admin.index"))
    action = request.form.get("action", "")
    title, summary, params, error = _describe_confirm_action(action, request.form)
    if error:
        flash(error, "error")
        return redirect(_safe_admin_next())
    fields = [
        (k, v)
        for k, v in request.form.items()
        if k not in ("action", "confirmed", "code")
    ]
    if request.form.get("confirmed") == "1":
        ok, err = _verify_admin_confirmation(request.form.get("code", ""))
        if not ok:
            return render_template(
                "admin_confirm.html",
                action=action,
                title=title,
                summary=summary,
                fields=fields,
                error=err,
                totp_configured=bool(_admin_totp_secret()),
            )
        try:
            message = _execute_confirm_action(action, params)
            flash(message, "ok")
        except game.GameError as exc:
            flash(str(exc), "error")
        return redirect(_safe_admin_next())
    return render_template(
        "admin_confirm.html",
        action=action,
        title=title,
        summary=summary,
        fields=fields,
        error=None,
        totp_configured=bool(_admin_totp_secret()),
    )


@admin_bp.route("/codes/<card_id>/release", methods=["POST"])
def level_code_release(card_id):
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    raw_min = (request.form.get("release_min") or "").strip()
    release_min = None
    if raw_min:
        try:
            release_min = float(raw_min)
        except ValueError:
            release_min = None
    try:
        game.release_level_code(db, card_id, request.form.get("code", ""), release_min=release_min)
    except game.GameError:
        pass
    return redirect(url_for("admin.index"))


@admin_bp.route("/codes/<card_id>/edit", methods=["POST"])
def level_code_edit(card_id):
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    try:
        game.edit_level_code(db, card_id, request.form.get("code", ""))
    except game.GameError:
        pass
    return redirect(url_for("admin.index"))


@admin_bp.route("/codes/<card_id>/hide", methods=["POST"])
def level_code_hide(card_id):
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    try:
        game.hide_level(db, card_id)
    except game.GameError:
        pass
    return redirect(url_for("admin.index"))


@admin_bp.route("/codes/<card_id>/reset", methods=["POST"])
def level_code_reset(card_id):
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    try:
        game.reset_level_code(db, card_id)
    except game.GameError:
        pass
    return redirect(url_for("admin.index"))


@admin_bp.route("/teams/add", methods=["POST"])
def team_add():
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    name = request.form.get("name", "").strip()
    password = request.form.get("password", "").strip() or "borderland"
    try:
        game.create_team(db, name, password)
        flash(f"Team '{name}' added.", "ok")
    except game.GameError as exc:
        flash(str(exc), "error")
    return redirect(url_for("admin.index"))


@admin_bp.route("/teams/import", methods=["POST"])
def teams_import():
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    added = 0
    skipped = []
    for line in request.form.get("lines", "").splitlines():
        line = line.strip()
        if not line:
            continue
        parts = [p.strip() for p in line.split(",")]
        name = parts[0]
        password = parts[1] if len(parts) > 1 and parts[1] else "borderland"
        try:
            game.create_team(db, name, password)
            added += 1
        except game.GameError as exc:
            skipped.append(f"{name or '(blank)'}: {exc}")
    msg = f"Imported {added} team(s)."
    if skipped:
        msg += f" Skipped {len(skipped)}: " + "; ".join(skipped[:5])
        if len(skipped) > 5:
            msg += f" (+{len(skipped) - 5} more)"
    flash(msg, "ok" if added else "error")
    return redirect(url_for("admin.index"))


@admin_bp.route("/teams/<int:team_id>")
def team_detail(team_id):
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    now = game.now_game(db)
    game.resolve_timeouts(db, now)
    try:
        team = game.get_team(db, team_id)
    except game.GameError:
        abort(404)
    attempts = []
    for r in db.execute(
        "SELECT * FROM attempts WHERE team_id=? ORDER BY started_at DESC", (team_id,)
    ).fetchall():
        card = CARD_BY_ID.get(r["card_id"])
        attempts.append({
            "id": r["id"],
            "card_id": r["card_id"],
            "title": card["title"] if card else r["card_id"],
            "status": r["status"],
            "started_at": r["started_at"],
            "finished_at": r["finished_at"],
            "wrong_tries": r["wrong_tries"],
            "remaining_sec": (
                max(0.0, r["deadline_at"] - now) if r["status"] == "active" else 0.0
            ),
        })
    ledger = [
        dict(r)
        for r in db.execute(
            "SELECT * FROM ledger WHERE team_id=? ORDER BY id DESC", (team_id,)
        ).fetchall()
    ]
    return render_template(
        "admin_team.html",
        team=team,
        attempts=attempts,
        ledger=ledger,
        points=game.team_points(db, team_id),
        visa_raw_min=game.visa_raw_minutes(db, team_id, now),
        now=now,
    )


@admin_bp.route("/teams/<int:team_id>/edit", methods=["POST"])
def team_edit(team_id):
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    try:
        old = game.get_team(db, team_id)
        name = request.form.get("name", "")
        password = request.form.get("password", "")
        new_name = game.update_team(db, team_id, name, password)
        msg = f"Team updated: {new_name}."
        if new_name != old["name"]:
            msg += (
                " Name changed — challenge app state is keyed by team name, so "
                "existing challenge-app progress starts fresh under the new name."
            )
        if password.strip():
            msg += " Password changed; active team sessions were logged out."
        flash(msg, "ok")
    except game.GameError as exc:
        flash(str(exc), "error")
        if "not found" in str(exc).lower():
            return redirect(url_for("admin.index"))
    return redirect(url_for("admin.team_detail", team_id=team_id))


@admin_bp.route("/teams/<int:team_id>/toggle", methods=["POST"])
def team_toggle(team_id):
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    try:
        team = game.get_team(db, team_id)
        disabled = not bool(team["disabled"])
        name = game.set_team_disabled(db, team_id, disabled)
        flash(
            f"Team '{name}' {'disabled' if disabled else 'enabled'}."
            + (" Active sessions were logged out." if disabled else ""),
            "info",
        )
    except game.GameError as exc:
        flash(str(exc), "error")
    return redirect(_safe_admin_next())


@admin_bp.route("/teams/<int:team_id>/logout", methods=["POST"])
def team_logout(team_id):
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    try:
        name = game.force_team_logout(db, team_id)
        flash(f"Team '{name}' logged out of all sessions.", "info")
    except game.GameError as exc:
        flash(str(exc), "error")
    return redirect(_safe_admin_next())


@admin_bp.route("/attempts/<int:attempt_id>/resolve", methods=["POST"])
def attempt_resolve(attempt_id):
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    action = request.form.get("action", "")
    db = get_db()
    now = game.now_game(db)
    try:
        game.admin_resolve_attempt(db, attempt_id, action, now)
        flash("Attempt resolved.", "ok")
    except game.GameError as exc:
        flash(str(exc), "error")
    return redirect(_safe_admin_next())


@admin_bp.route("/gm-script")
def gm_script():
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    path = os.path.join(ROOT_DIR, "docs", "gm_script_the_insider.md")
    if not os.path.exists(path):
        return "GM script not built. Run build_challenges.py.", 404
    with open(path, encoding="utf-8") as fh:
        return render_template("gm_script.html", script=fh.read())


@admin_bp.route("/export")
def export():
    if not _is_admin():
        return redirect(url_for("admin.admin_login"))
    db = get_db()
    now = game.now_game(db)
    game.resolve_timeouts(db, now)
    teams = [
        dict(r)
        for r in db.execute(
            "SELECT id, name, created_at, disabled, auth_version FROM teams"
        ).fetchall()
    ]
    attempts = [dict(r) for r in db.execute("SELECT * FROM attempts ORDER BY id").fetchall()]
    ledger = [dict(r) for r in db.execute("SELECT * FROM ledger ORDER BY id").fetchall()]
    level_codes = [dict(r) for r in db.execute("SELECT * FROM level_codes ORDER BY card_id").fetchall()]
    level_unlocks = [dict(r) for r in db.execute("SELECT * FROM level_unlocks ORDER BY team_id, card_id").fetchall()]
    return jsonify({
        "exported_at": now,
        "event": game.event_snapshot(db, now),
        "ranking": game.compute_ranking(db, now),
        "teams": teams,
        "attempts": attempts,
        "ledger": ledger,
        "level_codes": level_codes,
        "level_unlocks": level_unlocks,
    })
