"""All challenge flags and derived challenge constants in one place.

The platform, the challenge apps and the build script all import from here so
every component agrees on the answers.
"""

FLAGS = {
    # Spades
    "S3": "BRDL{sq1_1nj3ct10n_w3lc0m3}",
    "S6": "BRDL{p4tch3d_sqli_s4f3}",
    "S9": "BRDL{ch41n_r34ct10n_s0lv3d}",
    "SK": "BRDL{f0rtr3ss_4tt4ck_d3f3nd}",
    # Clubs
    "C3": "BRDL{tw0_h4lv3s_m4k3_0n3}",
    "C6": "BRDL{sp1l1t_k3y_f0und}",
    "C9": "BRDL{r3l4y_p4ss3d}",
    "CK": "BRDL{4ss3mbly_l1n3_c0mpl3t3}",
    # Diamonds
    "D3": "BRDL{c1ph3r_ch41n_unl0ck3d}",
    "D6": "BRDL{l0g1c_g4t3s_h4sh3d}",
    "D9": "BRDL{cr4ckm3_p4ss3d}",
    "DK": "BRDL{v4ult_r3v3rs3d_0p3n}",
    # Hearts
    "H3": "BRDL{ph1sh_0r_r34l_sp0tt3d}",
    "H6": "BRDL{trust_but_verify}",
    "H9": "BRDL{INV-2043_ACCT-88231}",
    # Hearts King is a GM-run role-play; no flag.
    "HK": None,
    # Joker (two stages)
    "JK_S1": "JOKER{BORDER}",
    "JK_S2": "JOKER{ADAPT_AND_SURVIVE}",
}

# ---- Joker constants ----
JOKER_STAGE1_B64 = "Qk9SREVS"          # base64("BORDER")
JOKER_STAGE1_KEY = "BORDER"
JOKER_TWIST_KEY = "REDROB"             # reversed first key
JOKER_PLAINTEXT = "ADAPT_AND_SURVIVE"

# ---- Logic Gate (D6) constants ----
LOGIC_N = 49706
LOGIC_HASH_PREFIX = "ad93"             # sha256("49706")[:4]

# ---- Split Key (C6) pieces: concatenated in order log -> capture -> image ----
C6_PART1 = "BRDL{sp1l1t_"
C6_PART2 = "k3y_f"
C6_PART3 = "0und}"

# ---- Two Halves (C3) pieces ----
C3_PART_A = "BRDL{tw0_h4lv3s_"
C3_PART_B = "m4k3_0n3}"

# ---- Assembly Line (CK) keys ----
CK_KEY1 = "ALPHA-7"
CK_KEY2 = "BRAVO-9"
CK_XOR_KEY = CK_KEY1 + CK_KEY2

# ---- Fortress (SK) pieces ----
SK_PART_A = "BRDL{f0rtr3ss_"
SK_PART_B = "4tt4ck_d3f3nd}"

# ---- Relay (C9) stage 1 answer ----
C9_STAGE1_ANSWER = "R3L1_P4SS"
C9_STAGE1_B64 = "UjNMMV9QNFNT"         # base64(C9_STAGE1_ANSWER)

# Sanity: pieces join back to the full flags.
assert C3_PART_A + C3_PART_B == FLAGS["C3"]
assert C6_PART1 + C6_PART2 + C6_PART3 == FLAGS["C6"]
assert SK_PART_A + SK_PART_B == FLAGS["SK"]
