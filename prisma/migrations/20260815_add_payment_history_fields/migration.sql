-- Add provider tracking to Subscription
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "provider" TEXT DEFAULT 'razorpay';

-- Add payment history fields to PaymentEvent
ALTER TABLE "PaymentEvent" ADD COLUMN IF NOT EXISTS "provider" TEXT DEFAULT 'unknown';
ALTER TABLE "PaymentEvent" ADD COLUMN IF NOT EXISTS "method" TEXT;
ALTER TABLE "PaymentEvent" ADD COLUMN IF NOT EXISTS "planKey" TEXT;
ALTER TABLE "PaymentEvent" ADD COLUMN IF NOT EXISTS "billingCycle" TEXT;
ALTER TABLE "PaymentEvent" ADD COLUMN IF NOT EXISTS "periodStart" TIMESTAMP;
ALTER TABLE "PaymentEvent" ADD COLUMN IF NOT EXISTS "periodEnd" TIMESTAMP;
ALTER TABLE "PaymentEvent" ADD COLUMN IF NOT EXISTS "orgId" TEXT;

-- Indexes
CREATE INDEX IF NOT EXISTS "PaymentEvent_provider_idx" ON "PaymentEvent"("provider");
CREATE INDEX IF NOT EXISTS "PaymentEvent_orgId_idx" ON "PaymentEvent"("orgId");
