#!/usr/bin/env python3
"""Run the Borderland Protocol game platform."""
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from app import create_app
from config import PLATFORM_PORT

app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=PLATFORM_PORT, debug=False, threaded=True)
