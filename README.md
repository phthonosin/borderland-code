# Borderland Protocol

Event game platform for the Borderland Protocol cybersecurity game:

- a Flask + SQLite **game platform** (team login, visa timer, card attempts, unlocks, phases, Joker twist, scoring, scoreboard, organizer admin);
- **16 cards** (12 number cards, 3 Kings + 1 optional King, and the Joker) with 8 small standalone challenge web apps, downloadable artifacts and two reverse-engineering binaries;
- fully self-contained: no CTFd, no external services, no third-party Python packages beyond Flask.

All flags and challenge constants live in `challenges/flags.py`.

## Quick start (local)

Requirements: Python 3.10+ (tested on 3.14), `gcc`, `ping` (`iputils-ping`). `tshark`/`exiftool` are optional tools for players, not needed by the server.

```bash
cd borderland-code
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Build downloadable artifacts and the crackme/vault binaries.
python build_challenges.py

# Terminal 1: platform on http://localhost:5000
export ADMIN_PASSWORD='pick-a-strong-password'
export SECRET_KEY='pick-a-long-random-string'
python run_platform.py

# Terminal 2: all 8 challenge apps on ports 5001-5008
python scripts/run_challenges.py
```

Open <http://localhost:5000> for teams, <http://localhost:5000/admin> for the organizer.
`config.py` loads a `.env` file from the project root if present (real environment variables win).
If neither `.env` nor the environment sets `ADMIN_PASSWORD`, the default is `borderland-admin` (the admin page shows a warning). The team login at `/login` uses team accounts, not the admin password.

To preview the team POV with fake teams already seeded with some progress:

```bash
python scripts/seed_demo.py            # starts the event at Phase 1 (minute 16)
python scripts/seed_demo.py --reset --offset 91   # wipe event state and start at Phase 2
```

Demo logins: `demo_alpha / alpha123` (fresh), `demo_bravo / bravo123` (210 pts, CK unlocked in Phase 2), `demo_charlie / charlie123` (210 pts, HK unlocked in Phase 2), `demo_delta / delta123` (30 pts, one failed card), `demo_echo / echo123` (180 pts), `demo_foxtrot / foxtrot123` (fresh).

1. Log in to `/admin` and add teams (one by one or `name,password` lines).
2. Click **Set event start** with offset `0` when the event begins.
3. Teams log in at `/`, open cards, start timers, submit flags. The scoreboard is at `/scoreboard` (`?projector=1` for a big-screen view).

## Schedule (180 minutes, no overlapping phases)

| Minutes | Phase | What happens |
|---|---|---|
| 0-15 | Welcome | Rules, team login. Global event clock runs; visa is frozen at 90:00. |
| 15-90 | Phase 1 - Number cards | 12 number cards open (10-15 min each). Visa ticks only while a team is inside an active level. |
| 90-150 | Phase 2 - Face cards | Kings open (25-30 min each) if the team cleared any 3 number cards (any suits or ranks). |
| 150-170 | Phase 3 - The Joker | Top 5 teams (snapshot taken at minute 150) may play. Twist at minute 160. All card timers cut off at minute 170. |
| 170-180 | Results | Scores locked. |

All times are in "game time" = real time + admin clock offset. Phase windows are enforced server-side.

## Scoring rules

- Card value `V`: number cards 3 / 6 / 9, Kings 13, Joker 15.
- Win: **+10V points** and **+2V minutes visa**.
- Fail (wrong flag, give up, timeout): **-V minutes visa**, **0 points**.
- A wrong flag submission fails the card immediately. One attempt per card per team. One active card per team at a time.
- Kings unlock after clearing any 3 number cards (any suits or ranks). `SK` (Fortress) is marked optional.
- Two clocks: the **global event clock** always runs (phase windows, card deadlines); the **visa clock** starts at 90 minutes and is frozen outside levels. It only ticks down while the team has an active level attempt, then freezes again when the card is won, failed, abandoned or times out. Wins add visa minutes, failures subtract them.
  - `visa_zero_mode = "gentle"` (default): at 0 visa a team can keep playing for points.
  - `visa_zero_mode = "hard"`: at 0 visa the team is out and cannot start cards.
- Level access codes: organizers can release a code for any level (teams must enter it once on the card page before the dossier opens and the card can start), edit the code, hide the level from team dashboards, or reset it. Levels with no released code behave as open (phase/lock rules only). A code can be scheduled for an event minute: before that time the level shows a countdown (`RELEASES SOON`) and cannot be entered; when the global clock reaches the release time the code is handed to teams on the card page, they type it in, unlock the level and start the challenge.
- Ranking: points desc, then visa time left desc, then earlier last submission.
- Joker: hidden from all teams (dashboard, card page and API) until they qualify as a finalist at the start of Phase 3. Only the top 5 in the ranking as of minute 150 may enter. Stage 1 is `JOKER{BORDER}`. Stage 2's ciphertext is shown from the start, but final answer submissions are only accepted from minute 160; the rules change at minute 160 (reverse the first key). Wrong Stage 1 before the twist has no penalty; wrong answer after the twist fails the card (-15 min visa). Win = +150 points, +30 min visa.

Configurable flags in `config.py` (`EVENT`): `visa_zero_mode`, `wrong_answer_fails`, phase times, Joker top N/fraction.

## Cards

| Card | Title | Solved via |
|---|---|---|
| S3 | Quick Injection | Web app 5001: SQL injection login bypass |
| S6 | Patch the Hole | Web app 5002 + `s6/app.py`: patch SQLi |
| S9 | Chain Reaction | Web app 5003: robots.txt -> diagnostics key -> admin -> LFI |
| SK (optional King) | Fortress | Web app 5004: command injection + patch grader |
| C3 | Two Halves | `c3/member1_half.txt` (Base64) + `c3/member2_half.txt` (ROT13) |
| C6 | Split Key | `c6/app.log` + `c6/capture.pcap` + `c6/card.png` |
| C9 | Relay | Web app 5005: two-stage unlock |
| CK | Assembly Line | Web app 5006 (SQLi) + `ck/capture.pcap` + `ck/ciphertext.txt` (XOR) |
| D3 | Cipher Lock | `d3/layers.txt` (Base64 -> Vigenere -> Caesar) |
| D6 | Logic Gate | Web app 5007: 5-attempt hash/boolean puzzle |
| D9 | Crackme | `d9/crackme` binary |
| DK | The Vault | `dk/the_vault` binary |
| H3 | Phish or Real | Web app 5008: timed 8-item quiz |
| H6 | Trust Game | `h6/chat_log.txt` + `h6/ciphertext.txt` (one bad hint) |
| H9 | Fake Invoice | `h9/INV-*.eml`: find the fraud |
| HK | The Insider | Organizer-run role-play; admin marks WIN/FAIL. Script at `/admin/gm-script` (from `docs/gm_script_the_insider.md`). No flag. |
| JK | Rules Change | Joker (hidden until team is a top-5 finalist at Phase 3): two stages, twist at minute 160 |

Challenge apps read the team name from `?team=` (the platform's "Open challenge app" link includes it); all per-team state is stored by team name in `data/challenge_state/*.db`.

## Challenge apps

| App | Port | Module |
|---|---|---|
| quick_injection | 5001 | `challenges.spades.quick_injection.app` |
| patch_the_hole | 5002 | `challenges.spades.patch_the_hole.app` |
| chain_reaction | 5003 | `challenges.spades.chain_reaction.app` |
| fortress | 5004 | `challenges.spades.fortress.app` |
| relay | 5005 | `challenges.clubs.relay.app` |
| assembly_line | 5006 | `challenges.clubs.assembly_line.app` |
| logic_gate | 5007 | `challenges.diamonds.logic_gate.app` |
| phish_or_real | 5008 | `challenges.hearts.phish_or_real.app` |

Start all: `python scripts/run_challenges.py` (add `--build` to rebuild artifacts first, `--only relay,logic_gate` to start a subset).

## Organizer controls (`/admin`)

Sensitive actions (set event start, rehearsal clock, reset game state, delete/reset team) always go through a **confirmation page** with a plain-language summary. If `ADMIN_TOTP_SECRET` is configured, confirming requires a 6-digit authenticator code (TOTP, one-time use per time step); otherwise it asks for `ADMIN_PASSWORD` again. Generate a secret and otpauth URI with:

```bash
python scripts/setup_admin_totp.py
```

- **Start / set event start** with an offset in minutes: `0` starts now, `15` jumps into Phase 1, `90` into Phase 2, `150` into Phase 3. Requires confirmation.
- **Rehearsal clock**: advance/rewind effective game time by N minutes without touching stored timestamps; reset to zero. Requires confirmation.
- **Active attempts**: mark role-play attempts (Hearts King) WIN or FAIL, or resolve any stuck attempt.
- **Level access codes**: per-level Release with optional release time in event minutes (blank/0 = now; blank code auto-generates), Edit, Hide (removes level from team dashboards/card pages) and Reset (clears code, time, hidden state and team unlocks). Before the scheduled time teams see a countdown; at that time the code appears on the card page for the team to enter.
- **Teams**: add (with feedback on errors), bulk import (`name,password` per line, reports added/skipped), search/sort, per-team detail page, edit name/password, disable/enable (blocks login and logs out), force logout, reset a team's progress (attempts, ledger, level unlocks) and delete. Delete and reset progress require confirmation.
- **Joker finalists**: shows the snapshot taken at Phase 3 start.
- **GM script**: Hearts King organizer script (admin-only).
- **Export JSON**: full event/ranking/teams/attempts/ledger export.
- **Reset game state**: keeps teams and level codes; clears event start, clock offset, attempts, ledger, Joker snapshot and level unlocks. Requires confirmation.

Rehearsal tip: add teams, set event start at offset 15, play a card, then use the clock shift to jump to 90 / 150 / 160 and verify Kings, Joker and the twist. `Reset game state` clears everything for the real run.

## Configuration

| Env var | Default | Meaning |
|---|---|---|
| `ADMIN_PASSWORD` | `borderland-admin` | Organizer login password. Change before the event. |
| `ADMIN_TOTP_SECRET` | empty | Optional base32 TOTP secret for 2FA confirmation of destructive admin actions. Empty = fall back to re-entering `ADMIN_PASSWORD`. |
| `ADMIN_TOTP_ISSUER` | `Borderland Protocol` | Issuer label shown in authenticator apps. |
| `SECRET_KEY` | dev value | Flask session signing key. Change before the event. |
| `PLATFORM_PORT` / `PORT` | `5000` | Platform port. |
| `BORDERLAND_DATA_DIR` | `./data` | Data root (SQLite DB, downloads, challenge state). |
| `CHALLENGE_URL_<APP>` | `http://localhost:<port>` | Base URL used in team browser links, e.g. `CHALLENGE_URL_QUICK_INJECTION`. |

For a LAN event, set `CHALLENGE_URL_*` to the host's LAN address (e.g. `http://192.168.1.20:5001`) so team browsers can reach the challenge apps. The apps themselves bind `0.0.0.0`.

## Tests

```bash
python -m pytest -q              # 36 tests: platform rules + admin controls + every challenge/artifact
python scripts/solve_all.py      # offline check that artifacts/binaries yield their flags
```

Tests cover phases/non-overlap, login, level code release/edit/hide/reset, hidden levels/Joker, wrong flag, timeout, abandon, one-active-attempt, King unlock, admin GM resolve, Joker snapshot/twist, visa gentle/hard, ranking tie-breaks, admin 2FA confirmation/TOTP replay guard, team edit/disable/force logout/reset/delete/import feedback, every challenge app via Flask test client, artifact decoding, and both binaries.

## Docker

`docker-compose.yml` deploys the platform plus five challenge apps: Quick Injection (5001), Chain Reaction (5003), Relay (5005), Logic Gate (5007), and Phish or Real (5008). The other challenge apps can still be run locally from `challenges/`.

```bash
cp .env.example .env   # edit ADMIN_PASSWORD and SECRET_KEY
docker compose up --build -d
```

Platform: <http://localhost:5000>, challenge apps: ports 5001, 5003, 5005, 5007, 5008. Published ports bind to `127.0.0.1` by default; set `BIND_ADDR=0.0.0.0` in `.env` for LAN access and update the `CHALLENGE_URL_*` values to the host's address. The image is multi-stage: build tools are left in the build stage, artifacts are built at image build time, and runtime runs as non-root UID 10001 with a read-only root filesystem, all capabilities dropped, `no-new-privileges`, resource limits, and per-service internal-only bridge networks (no outbound internet or cross-container networking). Named volumes keep `/app/data` persistent.

## Project layout

```
app/                    Flask platform (game rules, routes, templates, static)
challenges/
  flags.py              single source of truth for all flags/constants
  crypto_utils.py       base64/Caesar/ROT13/Vigenere/XOR helpers
  artifacts.py          hand-built pcap + PNG writers (no third-party libs)
  binaries.py           crackme/vault C sources and inverses
  spades/ clubs/ diamonds/ hearts/   standalone challenge apps
build_challenges.py     generates data/downloads/ and docs/gm_script_the_insider.md
run_platform.py         starts the game platform
scripts/run_challenges.py   starts all challenge apps
scripts/solve_all.py    organizer verification of artifact-based flags
docs/                   organizer-only GM script (not in data/downloads)
tests/                  pytest suite
config.py               schedule, ports, scoring thresholds, env vars
```

Do not give teams access to the repository, `challenges/flags.py`, `docs/`, or the admin panel. Teams only need the platform UI and the challenge app URLs.
