-- RevokeToken: DB-backed JWT revocation blocklist.
-- Replaces the in-memory Map with a persistent table so revocations survive
-- restarts and work across multiple app instances (no Redis required).

CREATE TABLE IF NOT EXISTS "RevokedToken" (
  id TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
  jti TEXT NOT NULL UNIQUE,
  "userId" TEXT NOT NULL,
  revokedAt TIMESTAMP NOT NULL DEFAULT now(),
  "expiresAt" TIMESTAMP NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT "RevokedToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "RevokedToken_jti_key" ON "RevokedToken"(jti);
CREATE INDEX IF NOT EXISTS "RevokedToken_expiresAt_idx" ON "RevokedToken"("expiresAt");
