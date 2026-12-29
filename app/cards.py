"""Card catalogue: all 12 number cards, 4 Kings (one optional) and the Joker."""
from challenges import flags as F
from challenges.crypto_utils import vigenere_encrypt
from config import EVENT

JOKER_CIPHERTEXT = vigenere_encrypt(F.JOKER_PLAINTEXT, F.JOKER_TWIST_KEY)

CARDS = [
    # ------------------------------------------------------------------ Spades
    {
        "id": "S3", "suit": "spades", "rank": "3", "kind": "number", "value": 3,
        "title": "Quick Injection", "phase": "phase1", "time_limit_min": 10,
        "app": "quick_injection",
        "summary": "Easy web login bypass.",
        "description": (
            "A tiny staff portal protects the admin page with a login form.\n\n"
            "Bypass the login, reach the admin page and the flag will be shown there.\n\n"
            "Open the app to begin."
        ),
    },
    {
        "id": "S6", "suit": "spades", "rank": "6", "kind": "number", "value": 6,
        "title": "Patch the Hole", "phase": "phase1", "time_limit_min": 12,
        "app": "patch_the_hole", "files": ["s6/app.py"],
        "summary": "Fix a SQL injection while a script keeps attacking.",
        "description": (
            "A user-lookup app is under attack. A script keeps firing SQL injection "
            "payloads at it.\n\n"
            "1. Download the vulnerable source (or read it in the app).\n"
            "2. Fix get_user() in app.py so it uses a parameterized query.\n"
            "3. Submit the patched file in the app. When the tests pass, the attacks "
            "stop and the flag is revealed."
        ),
    },
    {
        "id": "S9", "suit": "spades", "rank": "9", "kind": "number", "value": 9,
        "title": "Chain Reaction", "phase": "phase1", "time_limit_min": 15,
        "app": "chain_reaction",
        "summary": "A multi-step web attack, step by step.",
        "description": (
            "A three-step web attack chain inside one small app.\n\n"
            "Step 1: find a hidden endpoint (check what robots are told to stay away from).\n"
            "Step 2: use the key from that endpoint to open the admin panel.\n"
            "Step 3: the admin backup feature takes a filename - make it read a file "
            "it should not. The flag is inside that file."
        ),
    },
    {
        "id": "SK", "suit": "spades", "rank": "King", "kind": "king", "value": 13,
        "title": "Fortress", "phase": "phase2", "time_limit_min": 30,
        "app": "fortress", "optional": True,
        "summary": "Defend your own app while attacking it.",
        "description": (
            "Optional fourth King. Attack and defend.\n\n"
            "Attack: the ping service runs your input in a shell. Inject your way to "
            "part A of the flag (part_a.txt).\n"
            "Defend: submit a patched ping(host) function that answers legitimate hosts "
            "but blocks command injection. Passing the attack suite reveals part B.\n\n"
            "Concatenate part A + part B for the final flag."
        ),
    },
    # ------------------------------------------------------------------ Clubs
    {
        "id": "C3", "suit": "clubs", "rank": "3", "kind": "number", "value": 3,
        "title": "Two Halves", "phase": "phase1", "time_limit_min": 10,
        "files": ["c3/member1_half.txt", "c3/member2_half.txt"],
        "summary": "Each member holds half a key; combine them.",
        "description": (
            "Each member holds half of the key.\n\n"
            "Download member 1's half (Base64) and member 2's half (ROT13), decode "
            "both, and join them in order 1 then 2 to get the flag."
        ),
    },
    {
        "id": "C6", "suit": "clubs", "rank": "6", "kind": "number", "value": 6,
        "title": "Split Key", "phase": "phase1", "time_limit_min": 12,
        "files": ["c6/app.log", "c6/capture.pcap", "c6/card.png"],
        "summary": "Clues in a log, a capture and an image - one per member.",
        "description": (
            "Three members, three artifacts:\n"
            "- Member 1: app.log - find the Base64 piece and decode it.\n"
            "- Member 2: capture.pcap - follow the UDP payload for the second piece.\n"
            "- Member 3: card.png - inspect the image metadata (tEXt comment).\n\n"
            "Join the pieces in order 1, 2, 3 to get the flag."
        ),
    },
    {
        "id": "C9", "suit": "clubs", "rank": "9", "kind": "number", "value": 9,
        "title": "Relay", "phase": "phase1", "time_limit_min": 15,
        "app": "relay",
        "summary": "Stage 2 only starts after stage 1 passes.",
        "description": (
            "Stage 2 only unlocks after Stage 1 passes.\n\n"
            "In the relay app, Stage 1 gives you a Base64 string - decode it and "
            "submit the answer.\n"
            "Stage 2 then shows a hex ciphertext. Decrypt it with your Stage 1 answer "
            "as the repeating XOR key. The flag appears when Stage 2 passes."
        ),
    },
    {
        "id": "CK", "suit": "clubs", "rank": "King", "kind": "king", "value": 13,
        "title": "Assembly Line", "phase": "phase2", "time_limit_min": 30,
        "app": "assembly_line", "files": ["ck/capture.pcap", "ck/ciphertext.txt"],
        "summary": "Long chain across web, forensics and crypto.",
        "description": (
            "A chain across three domains; each member owns one stage.\n\n"
            "1. Web: bypass the staff login in the Assembly Line app. The dashboard "
            "gives Key 1 and points to the capture.\n"
            "2. Forensics: extract Key 2 from capture.pcap (follow the UDP payload).\n"
            "3. Crypto: XOR the hex ciphertext in ciphertext.txt with (Key 1 + Key 2) "
            "as the repeating key.\n\nThe result is the final flag."
        ),
    },
    # --------------------------------------------------------------- Diamonds
    {
        "id": "D3", "suit": "diamonds", "rank": "3", "kind": "number", "value": 3,
        "title": "Cipher Lock", "phase": "phase1", "time_limit_min": 10,
        "files": ["d3/layers.txt"],
        "summary": "Chain of classic ciphers (Caesar, Vigenere, Base64).",
        "description": (
            "layers.txt was encoded in three layers:\n"
            "Caesar shift (+3) -> Vigenere (key BORDER) -> Base64.\n\n"
            "Undo them in reverse: Base64 decode, Vigenere decrypt with key BORDER, "
            "then Caesar shift -3. The result is the flag."
        ),
    },
    {
        "id": "D6", "suit": "diamonds", "rank": "6", "kind": "number", "value": 6,
        "title": "Logic Gate", "phase": "phase1", "time_limit_min": 12,
        "app": "logic_gate",
        "summary": "Hash and boolean puzzle with limited attempts.",
        "description": (
            "Find a 5-digit number N such that:\n"
            "- all 5 digits are distinct\n"
            "- the digit sum is 26\n"
            "- N mod 97 = 42\n"
            "- N AND 0xFF = 0x2A\n"
            "- sha256(str(N)) starts with 'ad93'\n\n"
            "Submit N in the Logic Gate app. You get 5 attempts per team; the flag "
            "is revealed on success."
        ),
    },
    {
        "id": "D9", "suit": "diamonds", "rank": "9", "kind": "number", "value": 9,
        "title": "Crackme", "phase": "phase1", "time_limit_min": 15,
        "files": ["d9/crackme"],
        "summary": "Small program to reverse engineer.",
        "description": (
            "Download the binary. It checks a password with a simple per-character "
            "transform and compares the result to an embedded target.\n\n"
            "Recover the password. Submit it as the flag (BRDL{...}, lowercase inside)."
        ),
    },
    {
        "id": "DK", "suit": "diamonds", "rank": "King", "kind": "king", "value": 13,
        "title": "The Vault", "phase": "phase2", "time_limit_min": 30,
        "files": ["dk/the_vault"],
        "summary": "Hard reverse engineering with a light anti-debug check.",
        "description": (
            "Download the binary. It transforms your input through several rounds "
            "(rotate, XOR, add) and compares it against a target byte array.\n"
            "It also has a light anti-debug check: it notices when a debugger is "
            "attached.\n\nRecover the input that opens the vault. Submit it as the flag."
        ),
    },
    # ----------------------------------------------------------------- Hearts
    {
        "id": "H3", "suit": "hearts", "rank": "3", "kind": "number", "value": 3,
        "title": "Phish or Real", "phase": "phase1", "time_limit_min": 10,
        "app": "phish_or_real",
        "summary": "Quick-fire emails and SMS: real or fake?",
        "description": (
            "Quick-fire: eight emails and SMS messages. Mark each one REAL or PHISH.\n\n"
            "Wrong answers cost extra time: 60 seconds each from the quiz countdown "
            "(8 minutes base). Finish with time left and the flag is revealed.\n\n"
            "Open the app to start."
        ),
    },
    {
        "id": "H6", "suit": "hearts", "rank": "6", "kind": "number", "value": 6,
        "title": "Trust Game", "phase": "phase1", "time_limit_min": 12,
        "files": ["h6/chat_log.txt", "h6/ciphertext.txt"],
        "summary": "A teammate bot gives hints, but one is wrong.",
        "description": (
            "Your 'teammate bot' sent three hints for decoding ciphertext.txt in "
            "chat_log.txt.\n\n"
            "One hint is wrong. Work out which by testing the decode, recover the "
            "message, and submit the flag."
        ),
    },
    {
        "id": "H9", "suit": "hearts", "rank": "9", "kind": "number", "value": 9,
        "title": "Fake Invoice", "phase": "phase1", "time_limit_min": 15,
        "files": [
            "h9/INV-2038.eml", "h9/INV-2039.eml", "h9/INV-2040.eml",
            "h9/INV-2041.eml", "h9/INV-2043.eml",
        ],
        "summary": "Spot the fraud in a set of documents.",
        "description": (
            "Five invoices from this month's inbox. One is fraudulent.\n\n"
            "Find it and submit the flag as:\n"
            "BRDL{<INVOICE_NUMBER>_<FRAUDULENT_ACCOUNT>}\n"
            "using the exact strings shown on the invoice."
        ),
    },
    {
        "id": "HK", "suit": "hearts", "rank": "King", "kind": "king", "value": 13,
        "title": "The Insider", "phase": "phase2", "time_limit_min": 30,
        "files": ["hk/briefing.txt"], "gm_mode": True,
        "summary": "Controlled role-play with an organizer playing an employee.",
        "description": (
            "Role-play only. An organizer plays 'Maya', a scripted employee.\n\n"
            "Read briefing.txt, then talk to the organizer (in person or in the room "
            "they point you to) and try to get the secret passphrase from Maya, "
            "ethically and within the rules.\n\n"
            "The organizer marks this card won or failed. No flag is submitted."
        ),
    },
    # ------------------------------------------------------------------- Joker
    {
        "id": "JK", "suit": "joker", "rank": "JOKER", "kind": "joker",
        "value": EVENT["joker_value"], "title": "Rules Change", "phase": "phase3",
        "time_limit_min": 20,
        "summary": "Secret final challenge for the top 5 teams. The rules change halfway.",
        "description": (
            "Only the top 5 teams at the start of Phase 3 may enter.\n\n"
            "Two stages. Stage 1 gives you the first key. Stage 2's ciphertext is "
            "visible from the start - but the rules are not final until halfway "
            "through the phase.\n\n"
            "V = 15: win = +150 points and +30 visa minutes; fail = -15 visa minutes."
        ),
        "joker": {
            "stage1_prompt": (
                "Stage 1: decode the Base64 string below. That word is your first key. "
                "Submit it as JOKER{<KEY>}."
            ),
            "stage1_b64": F.JOKER_STAGE1_B64,
            "stage2_ciphertext": JOKER_CIPHERTEXT,
            "stage2_prompt": (
                "Stage 2: decrypt this Vigenere ciphertext with your first key: "
                f"{JOKER_CIPHERTEXT} - the plaintext is the flag, JOKER{{<PLAINTEXT>}}. "
                "Final submissions open at the halfway mark."
            ),
            "twist_text": (
                "RULE CHANGE: your first key is invalid. Reverse the letters of your "
                "first key and use that as the Vigenere key on the Stage 2 ciphertext. "
                "Final submissions are open now."
            ),
        },
    },
]

CARD_BY_ID = {card["id"]: card for card in CARDS}

SUIT_ORDER = ["spades", "clubs", "diamonds", "hearts", "joker"]
SUIT_SYMBOL = {"spades": "♠", "clubs": "♣", "diamonds": "♦", "hearts": "♥", "joker": "★"}
