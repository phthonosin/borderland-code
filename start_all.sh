#!/usr/bin/env bash
# Start the main Borderland Protocol platform (port 5000) and all 8 challenge apps (ports 5001-5008).
# Press Ctrl+C once to cleanly stop everything.

set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

PYTHON="${PYTHON:-python3}"
CHALLENGE_ARGS=()
if [[ "${1:-}" == "--build" ]]; then
  CHALLENGE_ARGS+=(--build)
fi

PLATFORM_PID=""
CHALLENGES_PID=""

cleanup() {
  echo ""
  echo "Stopping Borderland Protocol..."
  [[ -n "$CHALLENGES_PID" ]] && kill -TERM "$CHALLENGES_PID" 2>/dev/null || true
  [[ -n "$PLATFORM_PID" ]] && kill -TERM "$PLATFORM_PID" 2>/dev/null || true
  wait 2>/dev/null || true
  echo "All services stopped."
}
trap cleanup INT TERM EXIT

echo "Starting main platform on http://localhost:5000 ..."
"$PYTHON" run_platform.py &
PLATFORM_PID=$!

echo "Starting all 8 challenge apps on ports 5001-5008 ..."
"$PYTHON" scripts/run_challenges.py "${CHALLENGE_ARGS[@]}" &
CHALLENGES_PID=$!

cat <<'EOF'

Borderland Protocol is running!
  Platform   : http://localhost:5000  (login / dashboard / scoreboard / admin)
  Challenges :
    5001  Quick Injection  (Spades)
    5002  Patch the Hole   (Spades)
    5003  Chain Reaction   (Spades)
    5004  Fortress         (Spades)
    5005  Relay            (Clubs)
    5006  Assembly Line    (Clubs)
    5007  Logic Gate       (Diamonds)
    5008  Phish or Real    (Hearts)

Press Ctrl+C to stop all servers cleanly.
EOF

wait

