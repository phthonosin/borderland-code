"""Small, dependency-free crypto helpers used to build and solve challenges."""
import base64


def b64e(text: str) -> str:
    return base64.b64encode(text.encode()).decode()


def b64d(text: str) -> str:
    return base64.b64decode(text.encode()).decode()


def caesar(text: str, shift: int) -> str:
    """Shift A-Z/a-z letters by `shift`; leave all other characters unchanged."""
    out = []
    for ch in text:
        if "a" <= ch <= "z":
            out.append(chr((ord(ch) - 97 + shift) % 26 + 97))
        elif "A" <= ch <= "Z":
            out.append(chr((ord(ch) - 65 + shift) % 26 + 65))
        else:
            out.append(ch)
    return "".join(out)


def rot13(text: str) -> str:
    return caesar(text, 13)


def vigenere(text: str, key: str, decrypt: bool = False) -> str:
    """Classic Vigenere over A-Z/a-z. Non-letters pass through and do not consume key."""
    key = key.upper()
    out = []
    k = 0
    for ch in text:
        if ch.isalpha():
            shift = ord(key[k % len(key)]) - 65
            if decrypt:
                shift = -shift
            base = 65 if ch.isupper() else 97
            out.append(chr((ord(ch) - base + shift) % 26 + base))
            k += 1
        else:
            out.append(ch)
    return "".join(out)


def vigenere_encrypt(text: str, key: str) -> str:
    return vigenere(text, key, decrypt=False)


def vigenere_decrypt(text: str, key: str) -> str:
    return vigenere(text, key, decrypt=True)


def xor_hex(data: bytes, key: bytes) -> str:
    return bytes(b ^ key[i % len(key)] for i, b in enumerate(data)).hex()


def xor_hex_bytes(hex_text: str, key: bytes) -> bytes:
    raw = bytes.fromhex(hex_text.strip())
    return bytes(b ^ key[i % len(key)] for i, b in enumerate(raw))
