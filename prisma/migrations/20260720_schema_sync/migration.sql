-- Sync missing schema additions.
-- Requires a privileged connection (e.g. postgres superuser). The application
-- user only has DML on existing tables, so MIGRATION_DATABASE_URL must point
-- at the privileged role for this to apply cleanly.

-- Add User.termsAcceptedAt (evidence of T&C acceptance for GDPR/DPDP).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "termsAcceptedAt" TIMESTAMP;

-- PlanKey enum (idempotent).
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PlanKey') THEN
        CREATE TYPE "PlanKey" AS ENUM ('free', 'starter', 'business', 'enterprise', 'consultant');
    END IF;
END $$;

-- Plan table (idempotent).
CREATE TABLE IF NOT EXISTS "Plan" (
    "id" TEXT NOT NULL,
    "key" "PlanKey" NOT NULL,
    "name" TEXT NOT NULL,
    "priceMonthly" INTEGER NOT NULL DEFAULT 0,
    "priceAnnual" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "seatLimit" INTEGER NOT NULL DEFAULT 1,
    "features" JSONB,
    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Plan_key_key" ON "Plan"("key");

-- Subscription table (idempotent). FK to Organization/Plan omitted because
-- the application user cannot add FKs to pre-existing tables it does not own.
CREATE TABLE IF NOT EXISTS "Subscription" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "planKey" "PlanKey" NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "billingCycle" TEXT,
    "currentPeriodEnd" TIMESTAMP,
    "canceledAt" TIMESTAMP,
    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_orgId_key" ON "Subscription"("orgId");

-- ConsentPurpose table (idempotent).
CREATE TABLE IF NOT EXISTS "ConsentPurpose" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ConsentPurpose_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ConsentPurpose_key_key" ON "ConsentPurpose"("key");

