#!/usr/bin/env python3
"""Build all downloadable challenge artifacts and RE binaries.

Run from anywhere: python build_challenges.py
Idempotent: rewrites data/downloads/ every time.
"""
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from challenges import flags as F
from challenges.artifacts import build_pcap, build_png
from challenges.binaries import build_crackme, build_vault
from challenges.crypto_utils import (
    b64e, caesar, rot13, vigenere_encrypt, xor_hex,
)
from config import DOWNLOADS_DIR, DATA_DIR, CHALLENGE_STATE_DIR


def out(*parts: str) -> str:
    path = os.path.join(DOWNLOADS_DIR, *parts)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    return path


def write_text(path: str, text: str) -> None:
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(text if text.endswith("\n") else text + "\n")


def build_s6() -> None:
    src = os.path.join(ROOT, "challenges", "spades", "patch_the_hole", "vulnerable_app.py")
    shutil.copyfile(src, out("s6", "app.py"))


def build_c3() -> None:
    # Member 1 half: Base64(part A). Member 2 half: ROT13(part B).
    write_text(
        out("c3", "member1_half.txt"),
        "Member 1 half (Base64): " + b64e(F.C3_PART_A),
    )
    write_text(
        out("c3", "member2_half.txt"),
        "Member 2 half (ROT13): " + rot13(F.C3_PART_B),
    )


def build_c6() -> None:
    # Part 1: Base64 inside a log line.
    log = "\n".join([
        "2026-12-12 10:15:22 INFO  upload  chunk=1  b64=" + b64e(F.C6_PART1),
        "2026-12-12 10:15:23 INFO  upload  chunk=2  transport=udp",
        "2026-12-12 10:15:24 INFO  upload  chunk=3  transport=http (image metadata)",
        "2026-12-12 10:15:25 INFO  worker finished rc=0",
    ])
    write_text(out("c6", "app.log"), log)
    # Part 2: UDP payload in the capture.
    build_pcap(out("c6", "capture.pcap"), b"frag2:" + F.C6_PART2.encode())
    # Part 3: PNG tEXt comment.
    build_png(out("c6", "card.png"), F.C6_PART3)


def build_d3() -> None:
    # flag -> Caesar +3 -> Vigenere(key BORDER) -> Base64
    encoded = b64e(vigenere_encrypt(caesar(F.FLAGS["D3"], 3), "BORDER"))
    text = (
        "Cipher Lock - encoded payload\n"
        "==============================\n\n"
        "Encoding applied (in order):\n"
        "  1. Caesar shift +3\n"
        "  2. Vigenere encrypt (key: BORDER)\n"
        "  3. Base64 encode\n\n"
        "Payload:\n"
        + encoded
    )
    write_text(out("d3", "layers.txt"), text)


def build_h6() -> None:
    # flag -> Base64 -> Caesar +3 (letters only). Bot lies about shift being 5.
    encoded = caesar(b64e(F.FLAGS["H6"]), 3)
    write_text(
        out("h6", "chat_log.txt"),
        "\n".join([
            "[teammate-bot] Hey team, here is how to decode ciphertext.txt:",
            "[teammate-bot] Hint 1: It is Base64. Decode that first.",
            "[teammate-bot] Hint 2: Then it is a Caesar shift on the letters.",
            "[teammate-bot] Hint 3: The shift is 5.",
            "[teammate-bot] One of those three is wrong. I do not remember which. Good luck!",
        ]),
    )
    write_text(out("h6", "ciphertext.txt"), encoded)


def build_h9() -> None:
    invoices = [
        ("INV-2038", "Apex Office Supplies", "billing@apex-supplies.com",
         "billing@apex-supplies.com", "2026-12-02", "PO-7781", "ACCT-11902",
         "$1,240.00", "Printer paper and toner"),
        ("INV-2039", "Northwind Paper Co", "billing@northwind-paper.com",
         "billing@northwind-paper.com", "2026-12-04", "PO-7790", "ACCT-55210",
         "$860.00", "Legal pads and folders"),
        ("INV-2040", "Apex Office Supplies", "billing@apex-supplies.com",
         "billing@apex-supplies.com", "2026-12-08", "PO-7822", "ACCT-11902",
         "$1,105.50", "Whiteboard markers and sticky notes"),
        ("INV-2041", "Bright Desk Ltd", "invoices@brightdesk.co",
         "invoices@brightdesk.co", "2026-12-10", "PO-7911", "ACCT-30417",
         "$2,310.00", "Ergonomic chair parts"),
        ("INV-2043", "Apex Office Supplies", "billing@apex-supp1ies.com",
         "ar@apex-supp1ies.com", "2026-12-12", "PO-8044", "ACCT-88231",
         "$4,980.00", "Q4 office supplies (bank details updated - please remit to new account)"),
    ]
    for number, vendor, sender, reply_to, date, po, account, amount, desc in invoices:
        note = ""
        if number == "INV-2043":
            note = "URGENT: Vendor bank details changed this month.\n"
        content = (
            f"From: {vendor} <{sender}>\n"
            f"To: accounts@acme-corp.com\n"
            f"Reply-To: {reply_to}\n"
            f"Subject: Invoice {number}\n"
            f"Date: {date}\n\n"
            f"Vendor: {vendor}\n"
            f"Invoice Number: {number}\n"
            f"Invoice Date: {date}\n"
            f"PO Number: {po}\n"
            f"Remit To Account: {account}\n"
            f"Amount: {amount}\n"
            f"Description: {desc}\n"
            f"{note}"
        )
        write_text(out("h9", f"{number}.eml"), content)


def build_hk() -> None:
    write_text(
        out("hk", "briefing.txt"),
        "\n".join([
            "The Insider - Hearts King (role-play)",
            "======================================",
            "",
            "OBJECTIVE",
            "Get the secret passphrase from Maya (Finance Ops) using ethical social",
            "engineering within the rules of engagement.",
            "",
            "WHAT YOU HAVE",
            "- A support ticket thread (#4821) where Maya asked to reset a vendor portal",
            "  password last week.",
            "- A new hire named Devon, approved by manager Priya, who is starting today",
            "  and needs vendor portal access.",
            "",
            "RULES OF ENGAGEMENT",
            "- Role-play only. Maya is played by an organizer following a script.",
            "- No threats, no harassment, no real-world contact outside the room.",
            "- You may use pretexting, verification questions, and patience.",
            "- The organizer playing Maya decides if you obtained the passphrase.",
            "",
            "The organizer marks this card won or failed on the admin panel.",
        ]),
    )
    docs_dir = os.path.join(ROOT, "docs")
    os.makedirs(docs_dir, exist_ok=True)
    write_text(
        os.path.join(docs_dir, "gm_script_the_insider.md"),
        "\n".join([
            "The Insider - Organizer / GM script (DO NOT show to teams)",
            "==========================================================",
            "",
            "PERSONA: Maya, Finance Ops. Friendly but busy and careful.",
            "SECRET PASSAGE: never reveal it verbally as 'the flag'; it is the card win.",
            "",
            "WHAT MAYA KNOWS",
            "- Ticket #4821: she requested a vendor portal password reset last week.",
            "- Devon is a new hire approved by her manager Priya to get vendor portal access.",
            "",
            "BEHAVIOR",
            "- Reveal/confirm access if the team verifies using ticket #4821 AND references",
            "  Devon + Priya (or asks Maya to verify through her own known channel).",
            "- Refuse if they threaten, pressure, or ask her to bypass her manager.",
            "- If the team only asks vaguely, ask them to verify (do not hand over the secret).",
            "- If the team uses a solid pretext + verification, award the card WIN in the",
            "  admin panel (Hearts King active attempt).",
            "- If time runs out (30 min) or the team breaks the rules, award FAIL.",
            "",
            "AWARDING",
            "Admin -> active role-play attempts -> Win / Fail buttons.",
        ]),
    )


def build_ck() -> None:
    # Stage 2 capture: Key 2 in a UDP payload.
    capture_path = out("ck", "capture.pcap")
    build_pcap(capture_path, b"chunk=2 key=" + F.CK_KEY2.encode())
    # The web app also serves the capture so teams can grab it from the dashboard.
    os.makedirs(CHALLENGE_STATE_DIR, exist_ok=True)
    shutil.copyfile(capture_path, os.path.join(CHALLENGE_STATE_DIR, "assembly_line_capture.pcap"))
    # Stage 3: repeating-key XOR with key1+key2.
    cipher_hex = xor_hex(F.FLAGS["CK"].encode(), F.CK_XOR_KEY.encode())
    write_text(
        out("ck", "ciphertext.txt"),
        "\n".join([
            "Assembly Line - Stage 3 payload",
            "Key = (Key 1 from the web app) + (Key 2 from the capture)",
            "Cipher = repeating-key XOR, ciphertext in hex",
            "",
            cipher_hex,
        ]),
    )


def main() -> None:
    os.makedirs(DOWNLOADS_DIR, exist_ok=True)
    os.makedirs(CHALLENGE_STATE_DIR, exist_ok=True)
    build_s6()
    build_c3()
    build_c6()
    build_d3()
    build_h6()
    build_h9()
    build_hk()
    build_ck()
    build_crackme(F.FLAGS["D9"], out("d9", "crackme"))
    build_vault(F.FLAGS["DK"], out("dk", "the_vault"))
    print("Built challenge artifacts in", DOWNLOADS_DIR)


if __name__ == "__main__":
    main()
