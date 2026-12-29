"""SQLite schema and connection helpers."""
import json
import os
import sqlite3

from flask import current_app, g

SCHEMA = """
CREATE TABLE IF NOT EXISTS teams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at REAL NOT NULL,
    auth_version INTEGER NOT NULL DEFAULT 0,
    disabled INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id INTEGER NOT NULL,
    card_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    started_at REAL NOT NULL,
    deadline_at REAL NOT NULL,
    finished_at REAL,
    wrong_tries INTEGER NOT NULL DEFAULT 0,
    meta TEXT NOT NULL DEFAULT '{}',
    UNIQUE(team_id, card_id)
);

CREATE TABLE IF NOT EXISTS ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id INTEGER NOT NULL,
    delta_min REAL NOT NULL,
    reason TEXT NOT NULL,
    card_id TEXT,
    created_at REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS level_codes (
    card_id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT 'released',
    release_at REAL,
    updated_at REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS level_unlocks (
    team_id INTEGER NOT NULL,
    card_id TEXT NOT NULL,
    unlocked_at REAL NOT NULL,
    PRIMARY KEY (team_id, card_id)
);

CREATE TABLE IF NOT EXISTS admin_security (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
"""


def connect(db_path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path, timeout=15, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db(db_path: str) -> None:
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    conn = connect(db_path)
    conn.executescript(SCHEMA)
    # Lightweight migration for databases created before timed code release.
    code_cols = {r["name"] for r in conn.execute("PRAGMA table_info(level_codes)").fetchall()}
    if "release_at" not in code_cols:
        conn.execute("ALTER TABLE level_codes ADD COLUMN release_at REAL")
    # Lightweight migration for team admin controls (force logout, disable).
    team_cols = {r["name"] for r in conn.execute("PRAGMA table_info(teams)").fetchall()}
    if "auth_version" not in team_cols:
        conn.execute("ALTER TABLE teams ADD COLUMN auth_version INTEGER NOT NULL DEFAULT 0")
    if "disabled" not in team_cols:
        conn.execute("ALTER TABLE teams ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0")
    conn.commit()
    conn.close()


def get_db() -> sqlite3.Connection:
    if "db" not in g:
        g.db = connect(current_app.config["DB_PATH"])
    return g.db


def close_db(exc=None) -> None:
    conn = g.pop("db", None)
    if conn is not None:
        conn.close()


def state_get(conn: sqlite3.Connection, key: str, default=None):
    row = conn.execute("SELECT value FROM state WHERE key=?", (key,)).fetchone()
    if row is None:
        return default
    return json.loads(row["value"])


def state_set(conn: sqlite3.Connection, key: str, value) -> None:
    conn.execute(
        "INSERT INTO state(key, value) VALUES(?, ?) "
        "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        (key, json.dumps(value)),
    )
