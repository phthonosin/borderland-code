#!/usr/bin/env python3
"""Generate an ADMIN_TOTP_SECRET for 2FA confirmation of admin actions.

Prints the env line to add to .env and an otpauth:// URI you can add to an
authenticator app (Google Authenticator, Authy, 1Password, etc.).
"""
import argparse
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from app.totp import generate_secret, normalize_secret, provisioning_uri  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--account", default="admin", help="account label in the authenticator")
    parser.add_argument(
        "--issuer",
        default=os.environ.get("ADMIN_TOTP_ISSUER", "Borderland Protocol"),
        help="issuer label in the authenticator",
    )
    args = parser.parse_args()

    secret = generate_secret()
    uri = provisioning_uri(secret, account=args.account, issuer=args.issuer)
    print("Add this line to your .env (or environment):")
    print()
    print(f"ADMIN_TOTP_SECRET={secret}")
    print()
    print("Then add this account to your authenticator app (otpauth URI):")
    print(uri)
    print()
    print("Secret for manual entry:", normalize_secret(secret).rstrip("="))
    print("Destructive admin actions will ask for the current 6-digit code.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
