-- Add orgId column to PaymentEvent for direct scoping
ALTER TABLE "PaymentEvent" ADD COLUMN IF NOT EXISTS "orgId" TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS "PaymentEvent_orgId_createdAt_idx"
ON "PaymentEvent"("orgId", "createdAt");

-- Add unique constraint to prevent duplicate invoices per billing period
CREATE UNIQUE INDEX IF NOT EXISTS "Invoice_sub_period_unique"
ON "Invoice"("subscriptionId", "periodStart", "periodEnd")
WHERE "subscriptionId" IS NOT NULL;
