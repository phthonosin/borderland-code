"""Tests for all challenge apps and downloadable artifacts / binaries."""
import base64
import os
import re
import subprocess
import sys
import time
import uuid

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from challenges import flags as F  # noqa: E402
from challenges.crypto_utils import (  # noqa: E402
    b64d,
    caesar,
    rot13,
    vigenere_decrypt,
    xor_hex,
    xor_hex_bytes,
)
from config import DOWNLOADS_DIR  # noqa: E402


def _team():
    return "test-" + uuid.uuid4().hex


def _read(*parts):
    with open(os.path.join(DOWNLOADS_DIR, *parts), encoding="utf-8") as fh:
        return fh.read()


@pytest.fixture(scope="module", autouse=True)
def built_artifacts():
    subprocess.run(
        [sys.executable, os.path.join(ROOT, "build_challenges.py")],
        check=True, cwd=ROOT,
    )


# ------------------------------------------------------------------ S3
def test_s3_quick_injection_sqli():
    from challenges.spades.quick_injection import app as mod
    for payload in ("admin' or 1=1--", "admin' or 1=1 --"):
        client = mod.app.test_client()
        res = client.post(
            "/login",
            data={"username": payload, "password": "whatever"},
            follow_redirects=True,
        )
        assert res.status_code == 200
        assert F.FLAGS["S3"] in res.get_data(as_text=True)

    # Password-field injection with the real admin username also works.
    client = mod.app.test_client()
    res = client.post(
        "/login",
        data={"username": "admin", "password": "' OR 1=1 --"},
        follow_redirects=True,
    )
    assert res.status_code == 200
    assert F.FLAGS["S3"] in res.get_data(as_text=True)

    # An existing non-admin account cannot view the admin page.
    alice = mod.app.test_client()
    res = alice.post(
        "/login", data={"username": "alice", "password": "alicepw"},
        follow_redirects=True,
    )
    assert res.status_code == 403
    assert F.FLAGS["S3"] not in res.get_data(as_text=True)

    # Normal wrong creds still rejected.
    res = mod.app.test_client().post(
        "/login", data={"username": "admin", "password": "nope"},
        follow_redirects=True,
    )
    assert F.FLAGS["S3"] not in res.get_data(as_text=True)


# ------------------------------------------------------------------ S6
PATCHED_GET_USER = '''    query = "SELECT id, username, role FROM users WHERE username = ?"
    return conn.execute(query, (username,)).fetchone()'''


def _patched_source():
    src = _read("s6", "app.py")
    old = (
        '    query = f"SELECT id, username, role FROM users WHERE username = \'{username}\'"\n'
        "    return conn.execute(query).fetchone()"
    )
    assert old in src
    return src.replace(old, PATCHED_GET_USER)


def test_s6_patch_the_hole():
    from challenges.spades.patch_the_hole import app as mod
    client = mod.app.test_client()
    assert "vulnerable_app.py" in client.get("/source").get_data(as_text=True)

    bad = client.post("/submit", data={"code": _read("s6", "app.py")})
    assert F.FLAGS["S6"] not in bad.get_data(as_text=True)
    assert "SQL injection still works" in bad.get_data(as_text=True)

    good = client.post("/submit", data={"code": _patched_source()})
    assert F.FLAGS["S6"] in good.get_data(as_text=True)


# ------------------------------------------------------------------ S9
def test_s9_chain_reaction_chain():
    from challenges.spades.chain_reaction import app as mod
    client = mod.app.test_client()
    robots = client.get("/robots.txt").get_data(as_text=True)
    assert "/internal/diagnostics" in robots
    diag = client.get("/internal/diagnostics").get_json()
    key = diag["debug_key"]
    assert key == mod.DEBUG_KEY
    assert client.get("/admin").status_code == 403
    admin = client.get("/admin", query_string={"key": key})
    assert admin.status_code == 200
    assert "/admin/export" in admin.get_data(as_text=True)
    res = client.get(
        "/admin/export",
        query_string={"key": key, "file": "../chain_reaction_flag.txt"},
    )
    assert res.status_code == 200
    assert F.FLAGS["S9"] in res.get_data(as_text=True)


# ------------------------------------------------------------------ SK
SAFE_PING = '''import ipaddress
import subprocess


def ping(host):
    try:
        addr = str(ipaddress.ip_address((host or "").strip()))
    except ValueError:
        return "Invalid host"
    try:
        proc = subprocess.run(
            ["ping", "-c", "1", "-W", "1", addr],
            capture_output=True, text=True, timeout=5,
        )
    except Exception as exc:
        return "Ping unavailable: " + str(exc)
    return proc.stdout or proc.stderr or "No output"
'''


def test_sk_fortress_attack_and_defend():
    from challenges.spades.fortress import app as mod
    client = mod.app.test_client()

    # Attack: command injection reads part A.
    res = client.get("/ping", query_string={"host": "127.0.0.1; cat " + mod.PART_A_FILE})
    text = res.get_data(as_text=True)
    assert F.SK_PART_A in text

    # Vulnerable code fails the defense grader.
    bad = client.post("/submit_patch", data={"code": mod.SOURCE_SNIPPET})
    assert F.SK_PART_B not in bad.get_data(as_text=True)

    good = client.post("/submit_patch", data={"code": SAFE_PING})
    body = good.get_data(as_text=True)
    assert "Forbidden token" not in body
    assert F.SK_PART_B in body
    assert F.SK_PART_A + F.SK_PART_B == F.FLAGS["SK"]


# ------------------------------------------------------------------ C3
def test_c3_two_halves_artifact():
    m1 = _read("c3", "member1_half.txt").split(": ", 1)[1].strip()
    m2 = _read("c3", "member2_half.txt").split(": ", 1)[1].strip()
    flag = b64d(m1) + rot13(m2)
    assert flag == F.FLAGS["C3"]
    assert flag == F.C3_PART_A + F.C3_PART_B


# ------------------------------------------------------------------ C6
def test_c6_split_key_artifacts():
    log = _read("c6", "app.log")
    match = re.search(r"b64=([A-Za-z0-9+/=]+)", log)
    assert match
    part1 = b64d(match.group(1))
    with open(os.path.join(DOWNLOADS_DIR, "c6", "capture.pcap"), "rb") as fh:
        pcap = fh.read()
    assert b"frag2:" + F.C6_PART2.encode() in pcap
    part2 = F.C6_PART2
    with open(os.path.join(DOWNLOADS_DIR, "c6", "card.png"), "rb") as fh:
        png = fh.read()
    marker = b"Comment\x00"
    assert marker in png
    idx = png.find(marker) + len(marker)
    part3 = png[idx:idx + len(F.C6_PART3)].decode()
    assert part1 + part2 + part3 == F.FLAGS["C6"]


# ------------------------------------------------------------------ C9
def test_c9_relay_stage_unlock():
    from challenges.clubs.relay import app as mod
    team = _team()
    client = mod.app.test_client()

    res = client.get("/", query_string={"team": team})
    text = res.get_data(as_text=True)
    assert F.C9_STAGE1_B64 in text
    assert mod.STAGE2_CIPHERTEXT not in text  # stage 2 hidden until stage 1 passes
    assert F.FLAGS["C9"] not in text
    assert b64d(F.C9_STAGE1_B64) == F.C9_STAGE1_ANSWER

    res = client.post("/stage1", data={"team": team, "answer": "WRONG"})
    assert "Wrong Stage 1" in res.get_data(as_text=True)

    res = client.post("/stage1", data={"team": team, "answer": F.C9_STAGE1_ANSWER})
    text = res.get_data(as_text=True)
    assert "Stage 1 correct" in text
    assert mod.STAGE2_CIPHERTEXT in text
    assert F.FLAGS["C9"] not in text

    # Decrypt ciphertext with stage 1 answer.
    decrypted = xor_hex_bytes(mod.STAGE2_CIPHERTEXT, F.C9_STAGE1_ANSWER.encode()).decode()
    assert decrypted == F.FLAGS["C9"]

    res = client.post("/stage2", data={"team": team, "answer": F.FLAGS["C9"]})
    assert F.FLAGS["C9"] in res.get_data(as_text=True)

    # A different team cannot reuse the first team's stage 1 progress.
    other = client.get("/", query_string={"team": _team()}).get_data(as_text=True)
    assert mod.STAGE2_CIPHERTEXT not in other


# ------------------------------------------------------------------ CK
def test_ck_assembly_line_web_and_crypto():
    from challenges.clubs.assembly_line import app as mod
    client = mod.app.test_client()

    # Unauthenticated dashboard redirects.
    assert client.get("/dashboard").status_code == 302

    res = client.post(
        "/login",
        data={"username": "admin' -- ", "password": "x"},
        follow_redirects=True,
    )
    text = res.get_data(as_text=True)
    assert F.CK_KEY1 in text

    cap = client.get("/capture.pcap")
    assert cap.status_code == 200
    with open(os.path.join(DOWNLOADS_DIR, "ck", "capture.pcap"), "rb") as fh:
        pcap = fh.read()
    assert b"key=" + F.CK_KEY2.encode() in pcap
    assert pcap == cap.get_data()

    ciphertext = _read("ck", "ciphertext.txt").strip().splitlines()[-1].strip()
    decrypted = xor_hex_bytes(ciphertext, (F.CK_KEY1 + F.CK_KEY2).encode()).decode()
    assert decrypted == F.FLAGS["CK"]
    assert xor_hex(decrypted.encode(), F.CK_XOR_KEY.encode()) == ciphertext


# ------------------------------------------------------------------ D3
def test_d3_cipher_lock_artifact():
    text = _read("d3", "layers.txt")
    payload = [line.strip() for line in text.splitlines() if line.strip()][-1]
    stage = b64d(payload)
    stage = vigenere_decrypt(stage, "BORDER")
    flag = caesar(stage, -3)
    assert flag == F.FLAGS["D3"]


# ------------------------------------------------------------------ D6
def test_d6_logic_gate_app():
    from challenges.diamonds.logic_gate import app as mod
    assert mod.check_answer(str(F.LOGIC_N))
    assert not mod.check_answer("12345")
    assert mod.check_answer("49706")

    client = mod.app.test_client()
    team = _team()
    for i in range(5):
        res = client.post("/submit", data={"team": team, "answer": str(10000 + i)})
        assert F.FLAGS["D6"] not in res.get_data(as_text=True)
    # Locked out after 5 wrong attempts, even with the right answer.
    res = client.post("/submit", data={"team": team, "answer": str(F.LOGIC_N)})
    assert "No attempts left" in res.get_data(as_text=True)
    assert F.FLAGS["D6"] not in res.get_data(as_text=True)

    winner = _team()
    res = client.post("/submit", data={"team": winner, "answer": str(F.LOGIC_N)})
    assert F.FLAGS["D6"] in res.get_data(as_text=True)


# ------------------------------------------------------------------ D9
def test_d9_crackme_binary():
    binary = os.path.join(DOWNLOADS_DIR, "d9", "crackme")
    assert os.path.exists(binary)
    ok = subprocess.run([binary, F.FLAGS["D9"]], capture_output=True, text=True)
    assert ok.returncode == 0 and "Access granted" in ok.stdout
    bad = subprocess.run([binary, "wrong"], capture_output=True, text=True)
    assert bad.returncode != 0 and "Access granted" not in bad.stdout


# ------------------------------------------------------------------ DK
def test_dk_vault_binary():
    binary = os.path.join(DOWNLOADS_DIR, "dk", "the_vault")
    assert os.path.exists(binary)
    ok = subprocess.run([binary, F.FLAGS["DK"]], capture_output=True, text=True)
    assert ok.returncode == 0 and "The vault opens" in ok.stdout
    bad = subprocess.run([binary, "wrong"], capture_output=True, text=True)
    assert bad.returncode != 0 and "The vault opens" not in bad.stdout


# ------------------------------------------------------------------ H3
def test_h3_phish_or_real_app():
    from challenges.hearts.phish_or_real import app as mod
    client = mod.app.test_client()
    answers = {str(item["id"]): item["answer"] for item in mod.ITEMS}
    assert len(answers) == 8

    # Win path: all answered in time.
    team = _team()
    res = client.get("/", query_string={"team": team})
    assert "Phish or Real" in res.get_data(as_text=True)
    last = None
    for item_id, choice in answers.items():
        last = client.post(
            "/answer", data={"team": team, "item": item_id, "choice": choice}
        )
    assert F.FLAGS["H3"] in last.get_data(as_text=True)

    # Wrong answer adds 60s penalty.
    team2 = _team()
    client.get("/", query_string={"team": team2})
    wrong_choice = "real" if answers["1"] == "phish" else "phish"
    res = client.post(
        "/answer", data={"team": team2, "item": "1", "choice": wrong_choice}
    )
    assert "Wrong (+60s penalty)" in res.get_data(as_text=True)
    st = mod.store.get(team2, "quiz")
    assert st["wrong"] == 1

    # Expiry locks out the team.
    team3 = _team()
    client.get("/", query_string={"team": team3})
    st = mod.store.get(team3, "quiz")
    st["started_at"] = time.time() - 10000
    mod.store.set(team3, "quiz", st)
    res = client.get("/", query_string={"team": team3})
    text = res.get_data(as_text=True)
    assert "Time expired" in text
    assert F.FLAGS["H3"] not in text


# ------------------------------------------------------------------ H6
def test_h6_trust_game_artifact():
    cipher = _read("h6", "ciphertext.txt").strip()
    chat = _read("h6", "chat_log.txt")
    assert "shift is 5" in chat
    # Wrong hint says shift 5; correct shift is 3.
    stage = caesar(cipher, -3)
    flag = b64d(stage)
    assert flag == F.FLAGS["H6"]


# ------------------------------------------------------------------ H9
def test_h9_fake_invoice_artifacts():
    folder = os.path.join(DOWNLOADS_DIR, "h9")
    files = sorted(f for f in os.listdir(folder) if f.endswith(".eml"))
    assert len(files) == 5
    fraud = None
    for fname in files:
        body = _read("h9", fname)
        sender = re.search(r"^From: .*<([^>]+)>", body, re.M).group(1)
        inv = re.search(r"^Invoice Number: (\S+)", body, re.M).group(1)
        acct = re.search(r"^Remit To Account: (\S+)", body, re.M).group(1)
        if "supp1ies" in sender or "Updated bank details" in body or "bank details changed" in body:
            fraud = (inv, acct)
    assert fraud == ("INV-2043", "ACCT-88231")
    assert F.FLAGS["H9"] == f"BRDL{{{fraud[0]}_{fraud[1]}}}"


# ------------------------------------------------------------------ HK
def test_hk_briefing_public_and_gm_script_private():
    briefing = _read("hk", "briefing.txt")
    assert "Maya" in briefing
    assert not os.path.exists(os.path.join(DOWNLOADS_DIR, "hk", "gm_script.txt"))
    gm_path = os.path.join(ROOT, "docs", "gm_script_the_insider.md")
    assert os.path.exists(gm_path)
    with open(gm_path, encoding="utf-8") as fh:
        assert "Maya" in fh.read()


# --------------------------------------------------------------- Joker
def test_joker_crypto_is_derivable():
    assert base64.b64decode("Qk9SREVS").decode() == "BORDER"
    assert F.JOKER_STAGE1_KEY[::-1] == F.JOKER_TWIST_KEY
    # Stage 2 ciphertext from the card uses the twist key; reversing gives plaintext.
    from app.cards import JOKER_CIPHERTEXT
    assert vigenere_decrypt(JOKER_CIPHERTEXT, F.JOKER_TWIST_KEY) == F.JOKER_PLAINTEXT
    assert f"JOKER{{{F.JOKER_PLAINTEXT}}}" == F.FLAGS["JK_S2"]
    assert F.JOKER_TWIST_KEY == "REDROB"
