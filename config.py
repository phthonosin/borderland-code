"""Borderland Protocol - central configuration.

Default schedule follows the original 180-minute game plan, with the phases
made sequential (no overlap): 15 min welcome, 75 min numbers, 60 min face
cards, 20 min Joker, 10 min results.
"""
import os

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))


def _load_dotenv(path=None):
    """Load KEY=VALUE lines from .env without overriding real env vars."""
    path = path or os.path.join(ROOT_DIR, ".env")
    if not os.path.isfile(path):
        return
    with open(path, encoding="utf-8") as fh:
        for raw in fh:
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            if line.startswith("export "):
                line = line[7:].strip()
            if "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip()
            if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
                value = value[1:-1]
            if key:
                os.environ.setdefault(key, value)


_load_dotenv()

DATA_DIR = os.environ.get("BORDERLAND_DATA_DIR", os.path.join(ROOT_DIR, "data"))
DOWNLOADS_DIR = os.path.join(DATA_DIR, "downloads")
CHALLENGE_STATE_DIR = os.path.join(DATA_DIR, "challenge_state")
DB_PATH = os.path.join(DATA_DIR, "borderland.db")

ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "borderland-admin")
# Optional base32 TOTP secret for step-up confirmation of destructive admin
# actions. If empty, the panel falls back to re-entering ADMIN_PASSWORD.
ADMIN_TOTP_SECRET = os.environ.get("ADMIN_TOTP_SECRET", "").strip()
ADMIN_TOTP_ISSUER = os.environ.get("ADMIN_TOTP_ISSUER", "Borderland Protocol").strip() or "Borderland Protocol"
SECRET_KEY = os.environ.get("SECRET_KEY", "borderland-dev-secret-change-me")

EVENT = {
    "name": "Borderland Protocol",
    "duration_min": 180,
    "visa_initial_min": 90,
    # "gentle": at 0 visa the team can keep playing for points.
    # "hard":   at 0 visa the team is fully out (cannot start cards, no Joker).
    "visa_zero_mode": "gentle",
    # A wrong flag submission fails the card immediately (visa -V, 0 points).
    # Set False to allow retries until the card timer runs out.
    "wrong_answer_fails": True,
    "joker_top_n": 5,
    "joker_value": 15,
    "joker_twist_fraction": 0.5,
    "phases": [
        {"key": "welcome", "name": "Welcome, rules, team login", "start_min": 0, "end_min": 15},
        {"key": "phase1", "name": "Phase 1 - Number cards", "start_min": 15, "end_min": 90},
        {"key": "phase2", "name": "Phase 2 - Face cards", "start_min": 90, "end_min": 150},
        {"key": "phase3", "name": "Phase 3 - The Joker", "start_min": 150, "end_min": 170},
        {"key": "results", "name": "Scores locked, results", "start_min": 170, "end_min": 180},
    ],
}


def _challenge_url(key: str, port: int) -> str:
    return os.environ.get(f"CHALLENGE_URL_{key.upper()}", f"http://localhost:{port}")


CHALLENGE_PORTS = {
    "quick_injection": 5001,
    "patch_the_hole": 5002,
    "chain_reaction": 5003,
    "fortress": 5004,
    "relay": 5005,
    "assembly_line": 5006,
    "logic_gate": 5007,
    "phish_or_real": 5008,
}

CHALLENGE_APPS = {
    key: {"port": port, "url": _challenge_url(key, port)}
    for key, port in CHALLENGE_PORTS.items()
}

# Scoring math (section 3 of the plan)
def points_for(value: int) -> int:
    return value * 10


def visa_gain_minutes(value: int) -> int:
    return 2 * value


def visa_loss_minutes(value: int) -> int:
    return value


# Public port of the platform (used to build links from standalone challenge
# apps). Challenge containers also set PORT for their own listen port, so do
# not reuse PORT here.
PLATFORM_PORT = int(os.environ.get("PLATFORM_PORT", "5000"))
