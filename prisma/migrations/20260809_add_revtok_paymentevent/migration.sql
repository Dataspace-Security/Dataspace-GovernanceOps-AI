-- Add RevokedToken (userId column) and PaymentEvent tables.
-- These were previously recorded in _prisma_migrations but the tables
-- are missing in production. Created defensively with IF NOT EXISTS.
-- Column names use snake_case (payment_id, order_id) to match schema.prisma.

CREATE TABLE IF NOT EXISTS "RevokedToken" (
  id TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
  jti TEXT NOT NULL UNIQUE,
  "userId" TEXT NOT NULL,
  "expiresAt" TIMESTAMP NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT "RevokedToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "RevokedToken_jti_key" ON "RevokedToken"(jti);
CREATE INDEX IF NOT EXISTS "RevokedToken_expiresAt_idx" ON "RevokedToken"("expiresAt");

CREATE TABLE IF NOT EXISTS "PaymentEvent" (
  id TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
  order_id TEXT,
  payment_id TEXT NOT NULL UNIQUE,
  event TEXT NOT NULL,
  amount INTEGER NOT NULL,
  notes JSONB,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now()
);

-- Older installs used snake_case created_at; add the Prisma column expected by
-- the current schema before creating its index.
ALTER TABLE "PaymentEvent" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS "PaymentEvent_payment_id_key" ON "PaymentEvent"(payment_id);
CREATE INDEX IF NOT EXISTS "PaymentEvent_createdAt_idx" ON "PaymentEvent"("createdAt");
