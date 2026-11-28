#!/bin/sh
set -e

# Build DATABASE_URL from component env vars if not already provided
if [ -z "$DATABASE_URL" ] && [ -n "$POSTGRES_HOST" ] && [ -n "$POSTGRES_USER" ] && [ -n "$POSTGRES_PASSWORD" ] && [ -n "$POSTGRES_NAME" ]; then
  PORT="${POSTGRES_PORT:-5432}"
  SCHEMA="${POSTGRES_SCHEMA:-public}"
  export DATABASE_URL="postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@${POSTGRES_HOST}:${PORT}/${POSTGRES_NAME}?schema=${SCHEMA}&connection_limit=10"
fi

if [ -z "$DIRECT_URL" ] && [ -n "$DATABASE_URL" ]; then
  export DIRECT_URL="$DATABASE_URL"
fi

# Apply pending Prisma migrations at startup (fail the deploy on error).
if [ -d "/app/prisma" ] && [ -f "/app/prisma/schema.prisma" ]; then
  echo "[entrypoint] Applying pending Prisma migrations..."
  if ! npx prisma migrate deploy; then
    echo "[entrypoint] Migration deploy failed — aborting" >&2
    exit 1
  fi
fi

# Graceful shutdown: relay SIGTERM/SIGINT to the PID 1 process so in-flight
# requests finish before the container stops (REL-04).
_term() {
  echo "[entrypoint] Caught signal, forwarding to PID 1..."
  kill -TERM "$PID" 2>/dev/null
  wait "$PID"
  exit $?
}
trap '_term' TERM INT

exec "$@" &
PID=$!
wait "$PID"
exit $?
