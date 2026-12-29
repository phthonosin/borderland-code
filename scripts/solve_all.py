#!/usr/bin/env python3
"""Offline organizer verification: derive every artifact-based flag.

Run after `python build_challenges.py`. Challenge-app flags (S3/S6/S9/SK/
C9/CK/D6/H3) are covered by `pytest`; this script validates the pure
artifact/binaries path end-to-end.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from challenges import flags as F
from challenges.crypto_utils import b64d, caesar, rot13, vigenere_decrypt, xor_hex_bytes
from config import DOWNLOADS_DIR


def read(*parts):
    with open(os.path.join(DOWNLOADS_DIR, *parts), encoding="utf-8") as fh:
        return fh.read()


def main():
    solved = {}

    # C3
    m1 = read("c3", "member1_half.txt").split(": ", 1)[1].strip()
    m2 = read("c3", "member2_half.txt").split(": ", 1)[1].strip()
    solved["C3"] = b64d(m1) + rot13(m2)

    # C6
    log = read("c6", "app.log")
    p1 = b64d(re.search(r"b64=([A-Za-z0-9+/=]+)", log).group(1))
    with open(os.path.join(DOWNLOADS_DIR, "c6", "capture.pcap"), "rb") as fh:
        pcap = fh.read()
    p2 = F.C6_PART2.encode() if b"frag2:" + F.C6_PART2.encode() in pcap else b"??"
    with open(os.path.join(DOWNLOADS_DIR, "c6", "card.png"), "rb") as fh:
        png = fh.read()
    idx = png.find(b"Comment\x00") + len(b"Comment\x00")
    p3 = png[idx:idx + len(F.C6_PART3)]
    solved["C6"] = p1 + p2.decode() + p3.decode()

    # D3
    payload = [ln.strip() for ln in read("d3", "layers.txt").splitlines() if ln.strip()][-1]
    solved["D3"] = caesar(vigenere_decrypt(b64d(payload), "BORDER"), -3)

    # D9 / DK binaries
    for cid, sub, out_text in (("D9", ("d9", "crackme"), "Access granted"),
                               ("DK", ("dk", "the_vault"), "The vault opens")):
        path = os.path.join(DOWNLOADS_DIR, *sub)
        out = subprocess.run([path, F.FLAGS[cid]], capture_output=True, text=True)
        solved[cid] = F.FLAGS[cid] if out.returncode == 0 and out_text in out.stdout else "??"

    # H6
    solved["H6"] = b64d(caesar(read("h6", "ciphertext.txt").strip(), -3))

    # H9
    for fname in sorted(os.listdir(os.path.join(DOWNLOADS_DIR, "h9"))):
        body = read("h9", fname)
        if "supp1ies" in body:
            inv = re.search(r"^Invoice Number: (\S+)", body, re.M).group(1)
            acct = re.search(r"^Remit To Account: (\S+)", body, re.M).group(1)
            solved["H9"] = f"BRDL{{{inv}_{acct}}}"

    # CK (keys are also shown in the web app)
    hex_line = read("ck", "ciphertext.txt").strip().splitlines()[-1].strip()
    solved["CK"] = xor_hex_bytes(hex_line, (F.CK_KEY1 + F.CK_KEY2).encode()).decode()

    # Joker stage 2
    from app.cards import JOKER_CIPHERTEXT
    solved["JK_S2"] = "JOKER{" + vigenere_decrypt(JOKER_CIPHERTEXT, F.JOKER_TWIST_KEY) + "}"
    solved["JK_S1"] = "JOKER{" + b64d(F.JOKER_STAGE1_B64) + "}"

    ok = True
    for cid, got in solved.items():
        expected = F.FLAGS[cid] if cid != "JK_S1" else F.FLAGS["JK_S1"]
        status = "OK" if got == expected else "MISMATCH"
        if status != "OK":
            ok = False
        print(f"{cid:6} {status:9} {got}")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
