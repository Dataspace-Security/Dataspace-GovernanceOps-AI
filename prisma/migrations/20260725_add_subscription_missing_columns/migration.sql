-- Fix missing columns on Subscription table.
-- The initial migration created Subscription with an older shape.
-- The schema_sync migration used CREATE TABLE IF NOT EXISTS which does
-- NOT alter an existing table, so columns added after the initial deploy
-- were silently skipped. Add them now.

-- billingCycle: required by billing.ts line 71 (sub.billingCycle).
ALTER TABLE "Subscription"
  ADD COLUMN IF NOT EXISTS "billingCycle" TEXT NOT NULL DEFAULT 'monthly';

-- compExpiresAt: required by billing-status.ts for time-boxed comp grants.
ALTER TABLE "Subscription"
  ADD COLUMN IF NOT EXISTS "compExpiresAt" TIMESTAMP;

-- razorpaySubscriptionId: required by the Subscription model unique constraint.
ALTER TABLE "Subscription"
  ADD COLUMN IF NOT EXISTS "razorpaySubscriptionId" TEXT;

-- Partial unique index (ignores nulls — only one active Razorpay sub per org).
CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_razorpaySubscriptionId_key"
  ON "Subscription"("razorpaySubscriptionId")
  WHERE "razorpaySubscriptionId" IS NOT NULL;
