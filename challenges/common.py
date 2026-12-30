"""Shared helpers for the small standalone challenge apps."""
import html
import inspect
import json
import os
import sqlite3
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from config import CHALLENGE_APPS, CHALLENGE_STATE_DIR, PLATFORM_PORT


def _platform_base_url() -> str:
    """Resolve the main platform origin so challenge apps share fonts & 3D portal."""
    env = os.environ.get("PLATFORM_URL", "").strip().rstrip("/")
    if env:
        return env
    try:
        from flask import has_request_context, request
        if has_request_context():
            host = request.host.split(":")[0]
            return f"{request.scheme}://{host}:{PLATFORM_PORT}"
    except Exception:
        pass
    return f"http://localhost:{PLATFORM_PORT}"


def _detect_suit(suit: str = None) -> str:
    """Detect which card suit this challenge belongs to from caller path."""
    if suit:
        s = suit.strip().lower()
        if s in ("spades", "clubs", "diamonds", "hearts", "joker"):
            return s
    try:
        for frame in inspect.stack()[1:6]:
            fp = frame.filename.replace("\\", "/").lower()
            for name in ("spades", "clubs", "diamonds", "hearts"):
                if f"/challenges/{name}/" in fp:
                    return name
    except Exception:
        pass
    return ""


def page(title: str, body: str, suit: str = None) -> str:
    """Wrap challenge content in the unified Borderland Protocol cyber-arena UI."""
    base = html.escape(_platform_base_url(), quote=True)
    safe_title = html.escape(title)
    detected_suit = _detect_suit(suit)
    suit_label = detected_suit.upper() if detected_suit else "NODE"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#030001">
<title>{safe_title} - Borderland Protocol</title>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='31' fill='%23060103'/%3E%3Cg fill='none' stroke='%23ff281b' stroke-width='3.2' stroke-linecap='round'%3E%3Cpath d='M38.5 6.8A26 26 0 0 1 57.2 25.5'/%3E%3Cpath d='M57.2 38.5A26 26 0 0 1 38.5 57.2'/%3E%3Cpath d='M25.5 57.2A26 26 0 0 1 6.8 38.5'/%3E%3Cpath d='M6.8 25.5A26 26 0 0 1 25.5 6.8'/%3E%3C/g%3E%3Cpath fill='%231e222b' stroke='%23cfd7e5' stroke-width='2' d='M32 11.2C36.6 16.8 44.5 24.4 48 29.5C50.2 33.2 49 38.2 45.4 41C42.2 43.4 37 43 34 40L36.8 49L39.8 52H24.2L27.2 49L30 40C27 43 21.8 43.4 18.6 41C15 38.2 13.8 33.2 16 29.5C19.5 24.4 27.4 16.8 32 11.2Z'/%3E%3Cpolygon fill='%23ff281b' points='32,20.5 40.6,31.5 32,42.5 23.4,31.5'/%3E%3Ccircle cx='32' cy='31.5' r='2.4' fill='%23fff'/%3E%3C/svg%3E">
<style>
  @font-face {{ font-family: "Audiowide"; src: url("{base}/static/fonts/Audiowide-Regular.ttf") format("truetype"); font-weight: 400; font-display: swap; }}
  @font-face {{ font-family: "Orbitron"; src: url("{base}/static/fonts/Orbitron-700.ttf") format("truetype"); font-weight: 700; font-display: swap; }}
  @font-face {{ font-family: "Inter"; src: url("{base}/static/fonts/Inter-400.ttf") format("truetype"); font-weight: 400; font-display: swap; }}
  @font-face {{ font-family: "Inter"; src: url("{base}/static/fonts/Inter-600.ttf") format("truetype"); font-weight: 600; font-display: swap; }}
  @font-face {{ font-family: "JetBrains Mono"; src: url("{base}/static/fonts/JetBrainsMono-Regular.ttf") format("truetype"); font-weight: 400; font-display: swap; }}
  @font-face {{ font-family: "JetBrains Mono"; src: url("{base}/static/fonts/JetBrainsMono-Bold.ttf") format("truetype"); font-weight: 700; font-display: swap; }}

  :root {{
    --bg: #030001;
    --panel: rgba(16, 5, 8, 0.84);
    --line: rgba(255, 58, 38, 0.28);
    --line-strong: rgba(255, 76, 52, 0.65);
    --text: #f7f0ee;
    --muted: #b7a29c;
    --accent: #ff281b;
    --accent-2: #ff7354;
    --ember: #ffaa52;
    --green: #69e091;
    --font-display: "Audiowide", "Orbitron", system-ui, sans-serif;
    --font-head: "Orbitron", "Inter", system-ui, sans-serif;
    --font-body: "Inter", system-ui, -apple-system, "Segoe UI", sans-serif;
    --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  }}

  * {{ box-sizing: border-box; }}
  html, body {{ margin: 0; padding: 0; }}
  body {{
    background: var(--bg);
    color: var(--text);
    font-family: var(--font-body);
    min-height: 100vh;
    line-height: 1.5;
    overflow-x: hidden;
    -webkit-font-smoothing: antialiased;
  }}
  ::selection {{ background: rgba(255, 42, 26, 0.48); color: #fff; }}

  /* Background: matching obsidian radial portal + live 3D GLB canvas from platform */
  .fx {{
    position: fixed;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    overflow: hidden;
    background:
      radial-gradient(ellipse 66% 56% at 50% 48%, rgba(120, 10, 14, 0.22) 0%, rgba(28, 3, 6, 0.42) 48%, #000000 84%);
  }}
  .fx-3d {{
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
  }}

  /* Sticky obsidian glass topbar */
  .topbar {{
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.72rem clamp(1rem, 3vw, 2.2rem);
    border-bottom: 1px solid rgba(255, 62, 42, 0.2);
    background: rgba(6, 1, 3, 0.8);
    backdrop-filter: blur(16px) saturate(1.2);
    box-shadow: 0 10px 36px rgba(0, 0, 0, 0.55);
  }}
  .topbar::after {{
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: -1px;
    height: 1px;
    background: linear-gradient(90deg, transparent 4%, rgba(255, 58, 38, 0.85) 38%, rgba(255, 180, 160, 0.65) 50%, rgba(255, 58, 38, 0.85) 62%, transparent 96%);
    pointer-events: none;
  }}
  .brand {{
    display: flex;
    align-items: center;
    gap: 0.7rem;
    color: var(--text);
    text-decoration: none;
  }}
  .brand-mark {{
    width: 34px;
    height: 34px;
    flex: none;
    filter: drop-shadow(0 0 8px rgba(255, 42, 26, 0.55));
  }}
  .brand-text {{
    font-family: var(--font-display);
    font-size: clamp(0.86rem, 1.55vw, 1rem);
    letter-spacing: 0.12em;
    text-transform: uppercase;
    background: linear-gradient(180deg, #fff 0%, #d4dae4 42%, #757b88 68%, #eef1f7 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    white-space: nowrap;
  }}
  .brand-text span {{
    background: linear-gradient(180deg, #ffd0c4 0%, #ff462d 44%, #9e0a0e 72%, #ff7a5e 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }}
  .nav-pill {{
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.34rem 0.78rem;
    border: 1px solid rgba(255, 72, 48, 0.38);
    border-radius: 3px;
    background: rgba(255, 48, 30, 0.1);
    font-family: var(--font-mono);
    font-size: 0.65rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #ffd8cf;
    text-decoration: none;
    transition: border-color 0.16s ease, box-shadow 0.16s ease, background 0.16s ease;
  }}
  .nav-pill:hover {{
    color: #fff;
    border-color: rgba(255, 96, 70, 0.78);
    background: rgba(255, 58, 36, 0.24);
    box-shadow: 0 0 18px rgba(255, 48, 28, 0.26);
  }}
  .status-dot {{
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 10px var(--accent);
  }}

  /* Main content container */
  .wrap {{
    position: relative;
    z-index: 1;
    max-width: 820px;
    margin: clamp(1.6rem, 4vh, 2.8rem) auto 3rem;
    padding: 0 clamp(1rem, 3vw, 1.5rem);
  }}
  .challenge-kicker {{
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-family: var(--font-mono);
    font-size: 0.62rem;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: var(--accent-2);
    margin-bottom: 0.55rem;
  }}
  .panel {{
    position: relative;
    background: linear-gradient(160deg, rgba(16, 4, 7, 0.36), rgba(6, 2, 4, 0.46));
    border: 1px solid rgba(255, 76, 52, 0.38);
    border-radius: 4px;
    padding: 1.3rem 1.45rem;
    margin: 1.15rem 0;
    backdrop-filter: blur(6px) saturate(1.1);
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.08);
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.72);
  }}
  .panel::before {{
    content: "";
    position: absolute;
    left: 0;
    top: 0;
    width: 88px;
    height: 2px;
    background: linear-gradient(90deg, var(--accent), transparent);
    box-shadow: 0 0 14px rgba(255, 42, 26, 0.65);
  }}

  h1, h2, h3 {{
    margin: 0 0 0.6rem;
    line-height: 1.18;
    font-family: var(--font-head);
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #f8efec;
  }}
  h1 {{
    font-family: var(--font-display);
    font-weight: 400;
    font-size: clamp(1.55rem, 3.6vw, 2.2rem);
    background: linear-gradient(180deg, #fff 0%, #d4dae4 46%, #7d8392 85%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    filter: drop-shadow(0 3px 0 rgba(0, 0, 0, 0.6));
  }}
  h2 {{ font-size: 1rem; letter-spacing: 0.1em; }}
  h3 {{ font-size: 0.84rem; letter-spacing: 0.08em; color: #f3e4df; }}
  p {{ margin: 0.5rem 0; }}
  a {{ color: var(--accent-2); text-decoration: none; transition: color 0.15s ease; }}
  a:hover {{ color: #ffe0d6; }}
  .muted {{ color: var(--muted); font-size: 0.9rem; }}
  .mono {{ font-family: var(--font-mono); font-variant-numeric: tabular-nums; }}

  code, pre {{ font-family: var(--font-mono); }}
  pre {{
    background: rgba(6, 2, 4, 0.52);
    border: 1px solid rgba(255, 62, 42, 0.28);
    border-left: 2.5px solid var(--accent);
    padding: 0.9rem 1rem;
    border-radius: 3px;
    overflow-x: auto;
    color: #f5eae6;
    font-size: 0.84rem;
    line-height: 1.55;
  }}
  code {{
    background: rgba(255, 48, 30, 0.11);
    border: 1px solid rgba(255, 62, 42, 0.24);
    color: #ffc3b5;
    padding: 0.12rem 0.42rem;
    border-radius: 3px;
    font-size: 0.86em;
    word-break: break-all;
  }}

  label {{
    display: block;
    margin: 0.65rem 0 0.28rem;
    font-family: var(--font-mono);
    font-size: 0.66rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--muted);
  }}
  input, textarea, select {{
    background: rgba(6, 2, 4, 0.92);
    color: var(--text);
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 3px;
    padding: 0.66rem 0.82rem;
    font: inherit;
    font-size: 0.92rem;
    transition: border-color 0.16s ease, box-shadow 0.16s ease;
  }}
  input:focus, textarea:focus, select:focus {{
    outline: none;
    border-color: var(--accent);
    box-shadow: 0 0 0 3px rgba(255, 42, 26, 0.18), 0 0 20px rgba(255, 42, 26, 0.16);
  }}
  textarea, input[type=text], input[type=password] {{ width: 100%; box-sizing: border-box; }}

  button {{
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.42rem;
    margin-top: 0.7rem;
    padding: 0.66rem 1.25rem;
    border-radius: 3px;
    border: 1px solid #ff8266;
    background: linear-gradient(180deg, #ff5638 0%, #d41515 48%, #7d060a 100%);
    color: #fff;
    cursor: pointer;
    font-family: var(--font-head);
    font-size: 0.74rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    box-shadow: 0 0 22px rgba(255, 40, 22, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.28);
    transition: filter 0.16s ease, box-shadow 0.16s ease, transform 0.08s ease;
  }}
  button:hover {{
    filter: brightness(1.13);
    box-shadow: 0 0 32px rgba(255, 58, 34, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.34);
  }}
  button:active {{ transform: translateY(1px); }}
  button.alt {{
    background: linear-gradient(180deg, rgba(44, 18, 22, 0.9), rgba(16, 6, 9, 0.94));
    border-color: rgba(255, 255, 255, 0.18);
    color: var(--text);
    box-shadow: none;
  }}
  button.alt:hover {{
    border-color: var(--line-strong);
    box-shadow: 0 0 18px rgba(255, 42, 26, 0.2);
  }}

  .flag, .ok, .bad, .warn {{
    border-radius: 3px;
    padding: 0.78rem 1rem;
    margin: 0.8rem 0;
    font-size: 0.9rem;
    border: 1px solid var(--line);
    border-left-width: 3px;
    backdrop-filter: blur(8px);
    word-break: break-all;
  }}
  .flag, .ok {{
    background: rgba(105, 224, 145, 0.1);
    border-color: rgba(105, 224, 145, 0.55);
    color: #d8ffe4;
  }}
  .bad {{
    background: rgba(255, 38, 22, 0.13);
    border-color: rgba(255, 72, 50, 0.62);
    color: #ffd7d0;
  }}
  .warn {{
    background: rgba(245, 176, 65, 0.11);
    border-color: rgba(245, 176, 65, 0.58);
    color: #ffecc2;
  }}

  table {{ width: 100%; border-collapse: collapse; margin: 0.6rem 0; }}
  th, td {{ text-align: left; padding: 0.55rem 0.68rem; border-bottom: 1px solid rgba(255, 255, 255, 0.08); }}
  th {{
    font-family: var(--font-mono);
    font-size: 0.62rem;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--muted);
    border-bottom-color: rgba(255, 68, 46, 0.34);
  }}
  .suit-drag-hint {{
    position: fixed; right: 1.25rem; bottom: 1.15rem; z-index: 25;
    display: inline-flex; align-items: center; gap: 0.45rem;
    padding: 0.34rem 0.72rem;
    border: 1px solid rgba(255, 72, 48, 0.32); border-radius: 3px;
    background: rgba(10, 3, 5, 0.72); backdrop-filter: blur(8px);
    font-family: var(--font-mono); font-size: 0.58rem;
    letter-spacing: 0.16em; text-transform: uppercase;
    color: rgba(255, 204, 192, 0.78); pointer-events: none;
    transition: opacity 0.4s ease;
  }}
  .suit-drag-hint .dot {{ width: 5px; height: 5px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 8px var(--accent); }}
  .suit-drag-hint.is-used {{ opacity: 0.3; }}
  body.is-suit-over {{ cursor: grab; }}
  body.is-suit-grabbing, body.is-suit-grabbing * {{ cursor: grabbing !important; user-select: none !important; }}
  @media (max-width: 640px) {{
    .topbar {{ flex-wrap: wrap; gap: 0.55rem; }}
    .panel {{ padding: 1.05rem 1.05rem; }}
  }}
</style>
</head>
<body data-page="challenge" data-suit="{html.escape(detected_suit, quote=True)}">
  <div class="fx" aria-hidden="true">
    <canvas id="fx3d" class="fx-3d" data-glb="{base}/static/models/borderland_scene.glb?v=13"></canvas>
  </div>
  <header class="topbar">
    <a class="brand" href="{base}/dashboard">
      <svg class="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="c-bp-chrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6f8fc"/><stop offset=".4" stop-color="#9ca6b8"/><stop offset=".75" stop-color="#282d38"/><stop offset="1" stop-color="#dce3ee"/></linearGradient>
          <linearGradient id="c-bp-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#606a7c"/><stop offset=".55" stop-color="#1e222b"/><stop offset="1" stop-color="#0d0f15"/></linearGradient>
          <linearGradient id="c-bp-red" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb8a3"/><stop offset=".45" stop-color="#ff281b"/><stop offset="1" stop-color="#8e070a"/></linearGradient>
        </defs>
        <g fill="none" stroke="url(#c-bp-red)" stroke-width="2.9" stroke-linecap="round">
          <path d="M 38.5 6.8 A 26 26 0 0 1 57.2 25.5"/><path d="M 57.2 38.5 A 26 26 0 0 1 38.5 57.2"/>
          <path d="M 25.5 57.2 A 26 26 0 0 1 6.8 38.5"/><path d="M 6.8 25.5 A 26 26 0 0 1 25.5 6.8"/>
        </g>
        <g fill="#ff452c"><circle cx="32" cy="5.2" r="2.1"/><circle cx="58.8" cy="32" r="2.1"/><circle cx="32" cy="58.8" r="2.1"/><circle cx="5.2" cy="32" r="2.1"/></g>
        <path d="M 32 11.2 C 36.6 16.8 44.5 24.4 48.0 29.5 C 50.2 33.2 49.0 38.2 45.4 41.0 C 42.2 43.4 37.0 43.0 34.0 40.0 L 36.8 49.0 L 39.8 52.0 L 24.2 52.0 L 27.2 49.0 L 30.0 40.0 C 27.0 43.0 21.8 43.4 18.6 41.0 C 15.0 38.2 13.8 33.2 16.0 29.5 C 19.5 24.4 27.4 16.8 32 11.2 Z" fill="url(#c-bp-metal)" stroke="url(#c-bp-chrome)" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="32,20.5 40.6,31.5 32,42.5 23.4,31.5" fill="url(#c-bp-red)"/>
        <polygon points="32,24.4 37.6,31.5 32,38.6 26.4,31.5" fill="#ff7354"/>
        <rect x="10" y="30.5" width="44" height="2" rx="1" fill="#ff4e32" opacity="0.9"/>
        <circle cx="32" cy="31.5" r="2.3" fill="#ffffff"/>
      </svg>
      <span class="brand-text">Borderland <span>Protocol</span></span>
    </a>
    <a class="nav-pill" href="{base}/dashboard"><span class="status-dot"></span>&larr; Arena Dashboard</a>
  </header>
  <main class="wrap">
    <div class="challenge-kicker"><span class="status-dot"></span> {suit_label} CHALLENGE // {safe_title}</div>
    {body}
  </main>
  <script type="module" src="{base}/static/fx3d_glb.js?v=15"></script>
</body>
</html>"""


class StateStore:
    """Tiny JSON key/value store per team, one sqlite file per challenge app."""

    def __init__(self, name: str):
        os.makedirs(CHALLENGE_STATE_DIR, exist_ok=True)
        self.path = os.path.join(CHALLENGE_STATE_DIR, name + ".db")
        conn = self._conn()
        conn.execute(
            "CREATE TABLE IF NOT EXISTS kv (team TEXT, key TEXT, value TEXT, PRIMARY KEY(team, key))"
        )
        conn.commit()
        conn.close()

    def _conn(self):
        conn = sqlite3.connect(self.path, timeout=15)
        conn.row_factory = sqlite3.Row
        return conn

    def get(self, team: str, key: str, default=None):
        conn = self._conn()
        row = conn.execute(
            "SELECT value FROM kv WHERE team=? AND key=?", (team, key)
        ).fetchone()
        conn.close()
        if row is None:
            return default
        return json.loads(row["value"])

    def set(self, team: str, key: str, value) -> None:
        conn = self._conn()
        conn.execute(
            "INSERT INTO kv(team, key, value) VALUES(?, ?, ?) "
            "ON CONFLICT(team, key) DO UPDATE SET value=excluded.value",
            (team, key, json.dumps(value)),
        )
        conn.commit()
        conn.close()


def run_app(app, key: str) -> None:
    port = int(os.environ.get("PORT") or CHALLENGE_APPS[key]["port"])
    app.run(host="0.0.0.0", port=port, debug=False, threaded=True)
