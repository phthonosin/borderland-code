#!/bin/sh
set -eu

# The platform stores its SQLite DB and generated downloads under /app/data,
# which is mounted as a writable volume. Seed the built downloads into that
# volume on first start without overwriting anything already there.
mkdir -p /app/data/downloads
cp -an /opt/borderland/downloads/. /app/data/downloads/ 2>/dev/null || true

exec "$@"
