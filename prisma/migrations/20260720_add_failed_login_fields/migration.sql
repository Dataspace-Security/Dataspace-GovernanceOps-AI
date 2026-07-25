-- Add brute-force login-protection columns to User.
-- Safe to run on production: IF NOT EXISTS means no-op if already present.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "failedLoginCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lockedUntil" TIMESTAMPTZ;

-- Index already declared in schema: @@index([email, lockedUntil])
CREATE INDEX IF NOT EXISTS "User_email_lockedUntil_idx" ON "User"("email", "lockedUntil");

