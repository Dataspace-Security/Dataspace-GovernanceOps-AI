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

# Apply pending Prisma migrations at startup (idempotent)
if [ -d "/app/prisma" ] && [ -f "/app/prisma/schema.prisma" ]; then
  echo "[entrypoint] Applying pending Prisma migrations..."
  npx prisma migrate deploy || echo "[entrypoint] Migration deploy failed — app may have schema issues"
fi

exec "$@"
