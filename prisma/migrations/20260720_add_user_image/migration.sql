-- Add User.image column required by Auth.js Prisma adapter for OAuth providers
-- (Google, Microsoft sign-in stores the profile picture URL here).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "image" TEXT;

-- Create RevokedToken table for JWT revocation blocklist (DB-backed,
-- survives restarts, works across multiple app instances without Redis).
CREATE TABLE IF NOT EXISTS "RevokedToken" (
    "id"        TEXT        NOT NULL,
    "jti"       TEXT        NOT NULL,
    "userId"    TEXT        NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "RevokedToken_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "RevokedToken_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "RevokedToken_jti_key" ON "RevokedToken"("jti");
CREATE INDEX IF NOT EXISTS "RevokedToken_expiresAt_idx" ON "RevokedToken"("expiresAt");
