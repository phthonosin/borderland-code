"""Minimal RFC 6238 TOTP (stdlib only) for admin step-up confirmation."""
import base64
import binascii
import hashlib
import hmac
import os
import struct
import time
from urllib.parse import quote, urlencode


def generate_secret(num_bytes: int = 20) -> str:
    """Return a random base32 secret (no padding) suitable for env storage."""
    return base64.b32encode(os.urandom(num_bytes)).decode("ascii").rstrip("=")


def normalize_secret(secret: str) -> str:
    """Accept secrets with spaces/dashes/lowercase and restore base32 padding."""
    raw = "".join(ch for ch in str(secret or "").strip().upper() if ch not in " -\t")
    if not raw:
        return ""
    pad = (-len(raw)) % 8
    return raw + "=" * pad


def _hotp(key: bytes, counter: int, digits: int = 6) -> str:
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF
    return str(code_int % (10 ** digits)).zfill(digits)


def code_at(secret: str, counter: int, digits: int = 6) -> str:
    norm = normalize_secret(secret)
    if not norm:
        raise ValueError("TOTP secret is empty.")
    key = base64.b32decode(norm, casefold=True)
    return _hotp(key, int(counter), digits=digits)


def totp_now(secret: str, now: float = None, step: int = 30, digits: int = 6) -> str:
    now = time.time() if now is None else now
    return code_at(secret, int(now // step), digits=digits)


def verify(secret: str, code: str, now: float = None, step: int = 30,
           digits: int = 6, window: int = 1):
    """Return the matched time-step counter, or None if the code is invalid."""
    code = str(code or "").strip().replace(" ", "")
    if not secret or not code or not code.isdigit() or len(code) != digits:
        return None
    now = time.time() if now is None else now
    current = int(now // step)
    try:
        for counter in range(current - window, current + window + 1):
            if counter < 0:
                continue
            if hmac.compare_digest(code, _hotp_for(secret, counter, digits)):
                return counter
    except (ValueError, TypeError, binascii.Error):
        return None
    return None


def _hotp_for(secret: str, counter: int, digits: int) -> str:
    norm = normalize_secret(secret)
    if not norm:
        raise ValueError("TOTP secret is empty.")
    key = base64.b32decode(norm, casefold=True)
    return _hotp(key, counter, digits=digits)


def provisioning_uri(secret: str, account: str = "admin",
                     issuer: str = "Borderland Protocol") -> str:
    norm = normalize_secret(secret).rstrip("=")
    label = quote(f"{issuer}:{account}")
    params = urlencode({
        "secret": norm,
        "issuer": issuer,
        "algorithm": "SHA1",
        "digits": 6,
        "period": 30,
    })
    return f"otpauth://totp/{label}?{params}"
