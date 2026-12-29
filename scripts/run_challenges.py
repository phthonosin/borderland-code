#!/usr/bin/env python3
"""Start all standalone challenge apps as subprocesses.

Usage:
    python scripts/run_challenges.py            # start all 8 apps
    python scripts/run_challenges.py --build    # also (re)build artifacts first

The main game platform is started separately with `python run_platform.py`.
"""
import argparse
import os
import signal
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from config import CHALLENGE_APPS  # noqa: E402

MODULES = {
    "quick_injection": "challenges.spades.quick_injection.app",
    "patch_the_hole": "challenges.spades.patch_the_hole.app",
    "chain_reaction": "challenges.spades.chain_reaction.app",
    "fortress": "challenges.spades.fortress.app",
    "relay": "challenges.clubs.relay.app",
    "assembly_line": "challenges.clubs.assembly_line.app",
    "logic_gate": "challenges.diamonds.logic_gate.app",
    "phish_or_real": "challenges.hearts.phish_or_real.app",
}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--build", action="store_true", help="run build_challenges.py first")
    parser.add_argument("--only", help="comma-separated app keys to start")
    args = parser.parse_args()

    if args.build:
        subprocess.run([sys.executable, os.path.join(ROOT, "build_challenges.py")], check=True, cwd=ROOT)

    keys = list(MODULES)
    if args.only:
        keys = [k.strip() for k in args.only.split(",") if k.strip()]
        unknown = [k for k in keys if k not in MODULES]
        if unknown:
            parser.error(f"unknown app keys: {unknown}")

    procs = []
    for key in keys:
        port = CHALLENGE_APPS[key]["port"]
        env = dict(os.environ)
        env["PORT"] = str(port)
        proc = subprocess.Popen(
            [sys.executable, "-m", MODULES[key]],
            cwd=ROOT, env=env,
        )
        procs.append((key, proc))
        print(f"starting {key} on http://localhost:{port} (pid {proc.pid})")

    def shutdown(signum, frame):
        for _, p in procs:
            if p.poll() is None:
                p.terminate()
        sys.exit(0)

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    try:
        while True:
            time.sleep(1)
            for key, p in procs:
                if p.poll() is not None:
                    print(f"[warn] {key} exited with code {p.returncode}", file=sys.stderr)
    except KeyboardInterrupt:
        shutdown(None, None)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
