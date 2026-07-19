#!/usr/bin/env bash
# Verify the signup smoke-test user landed with consent + terms timestamps.
set -uo pipefail
DB=dataspace-governanceops-ai-db-1
docker exec "$DB" psql -U app -d dataspace -c \
  "SELECT email, role, \"consentAt\" IS NOT NULL AS consent, \"termsAcceptedAt\" IS NOT NULL AS terms, \"emailVerified\" IS NOT NULL AS verified FROM \"User\" WHERE email = 'dup-test@example.com';"
