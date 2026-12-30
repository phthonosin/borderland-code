# syntax=docker/dockerfile:1

# ---- Build stage: compile artifacts/binaries without shipping the toolchain ----
FROM python:3.12-slim AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends gcc libc6-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .

# Build downloadable artifacts and the RE binaries in the build stage only.
RUN python build_challenges.py

# ---- Runtime stage: minimal, non-root ----
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN groupadd --system --gid 10001 borderland \
    && useradd --system --uid 10001 --gid 10001 --home-dir /app --shell /usr/sbin/nologin borderland \
    && mkdir -p /app/data \
    && chown -R 10001:10001 /app

WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY --from=builder /app /app
# Seed downloadable artifacts outside the writable volume mount.
COPY --from=builder /app/data/downloads /opt/borderland/downloads
COPY docker/entrypoint-platform.sh /usr/local/bin/borderland-platform-entrypoint
RUN chmod 0755 /usr/local/bin/borderland-platform-entrypoint \
    && chown -R 10001:10001 /app /opt/borderland

USER 10001:10001

EXPOSE 5000
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "1", "--threads", "8", "--timeout", "60", "app:create_app()"]
