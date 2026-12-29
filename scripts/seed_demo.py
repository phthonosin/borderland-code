#!/usr/bin/env python3
"""Create demo teams (with some progress) so you can preview the team POV.

Usage:
    python scripts/seed_demo.py                  # add teams; start event at Phase 1 if not started
    python scripts/seed_demo.py --offset 91      # start event 91 min in (Phase 2: Kings unlocked for seeded teams)
    python scripts/seed_demo.py --no-start       # only add teams, do not touch event clock
    python scripts/seed_demo.py --reset          # also clear event state/attempts/ledger first

Demo logins (all passwords end in 123):
    demo_alpha / alpha123       fresh team, 0 points
    demo_bravo / bravo123       won S3, C3, C6, C9 (210 pts, CK unlocked in Phase 2)
    demo_charlie / charlie123   won H3, H6, H9, D3 (210 pts, HK unlocked in Phase 2)
    demo_delta / delta123       won S3, failed S9 (30 pts, low visa)
    demo_echo / echo123         won D9, S6, C3 (180 pts)
    demo_foxtrot / foxtrot123   fresh team, 0 points (6th place)
"""
import argparse
import os
import sqlite3
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from app import game  # noqa: E402
from app.cards import CARD_BY_ID  # noqa: E402
from app.db import connect, init_db, state_get, state_set  # noqa: E402
from config import DB_PATH, EVENT, visa_gain_minutes, visa_loss_minutes  # noqa: E402

DEMO_TEAMS = [
    ("demo_alpha", "alpha123"),
    ("demo_bravo", "bravo123"),
    ("demo_charlie", "charlie123"),
    ("demo_delta", "delta123"),
    ("demo_echo", "echo123"),
    ("demo_foxtrot", "foxtrot123"),
]

# Progress: team -> list of (card_id, "won"|"failed")
PROGRESS = {
    "demo_bravo": [("S3", "won"), ("C3", "won"), ("C6", "won"), ("C9", "won")],
    "demo_charlie": [("H3", "won"), ("H6", "won"), ("H9", "won"), ("D3", "won")],
    "demo_delta": [("S3", "won"), ("S9", "failed")],
    "demo_echo": [("D9", "won"), ("S6", "won"), ("C3", "won")],
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--offset", type=float, default=16.0,
                        help="minutes into the event to start at (default 16 = Phase 1)")
    parser.add_argument("--no-start", action="store_true", help="do not start the event")
    parser.add_argument("--reset", action="store_true",
                        help="clear event state, attempts and ledger first")
    args = parser.parse_args()

    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    init_db(DB_PATH)
    db = connect(DB_PATH)

    if args.reset:
        game.reset_event(db)

    now = game.now_game(db)
    if not args.no_start and state_get(db, "event_start") is None:
        state_set(db, "event_start", now - args.offset * 60.0)
        db.commit()
        print(f"Event started at offset {args.offset:g} min "
              f"({game.event_snapshot(db, now)['phase']['name'] if game.event_snapshot(db, now)['phase'] else 'no phase'}).")

    team_ids = {}
    for name, password in DEMO_TEAMS:
        row = db.execute("SELECT id FROM teams WHERE name=?", (name,)).fetchone()
        if row is None:
            try:
                game.create_team(db, name, password)
            except game.GameError:
                pass
            row = db.execute("SELECT id FROM teams WHERE name=?", (name,)).fetchone()
            print(f"created team {name} / {password}")
        else:
            print(f"team {name} already exists (password unchanged)")
        team_ids[name] = row["id"]

    finish = now - 5
    for name, events in PROGRESS.items():
        tid = team_ids[name]
        if db.execute("SELECT 1 FROM attempts WHERE team_id=? LIMIT 1", (tid,)).fetchone():
            continue
        for idx, (card_id, result) in enumerate(events):
            card = CARD_BY_ID[card_id]
            value = card["value"]
            at = finish + idx
            delta = visa_gain_minutes(value) if result == "won" else -visa_loss_minutes(value)
            db.execute(
                "INSERT INTO attempts(team_id, card_id, status, started_at, deadline_at, "
                "finished_at, meta) VALUES(?, ?, ?, ?, ?, ?, '{}')",
                (tid, card_id, result, at - 60, at, at),
            )
            db.execute(
                "INSERT INTO ledger(team_id, delta_min, reason, card_id, created_at) "
                "VALUES(?, ?, ?, ?, ?)",
                (tid, delta, "seeded " + result, card_id, at),
            )
        db.commit()
        print(f"seeded progress for {name}: {', '.join(c + '=' + r for c, r in events)}")

    print("\nDemo logins (open http://localhost:5000/login):")
    for name, password in DEMO_TEAMS:
        print(f"  {name:12s} / {password}")

    print("\nTip: in /admin use 'Advance clock' by +65 min to move from Phase 1 to Phase 2 (Kings), "
          "or +135 min to reach Phase 3 (Joker).")
    db.close()


if __name__ == "__main__":
    main()
