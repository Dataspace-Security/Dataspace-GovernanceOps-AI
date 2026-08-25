-- CreateTable: Invoice
-- Tracks invoices for subscription billing cycles.

CREATE TABLE IF NOT EXISTS "Invoice" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    "orgId" TEXT NOT NULL,
    "subscriptionId" TEXT,
    "planKey" TEXT NOT NULL DEFAULT 'free',
    "billingCycle" TEXT NOT NULL DEFAULT 'monthly',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "amountPaise" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "cashfreeOrderId" TEXT UNIQUE,
    "cashfreePaymentId" TEXT UNIQUE,
    "pdfStorageKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Invoice_orgId_createdAt_idx"
ON "Invoice"("orgId", "createdAt");

CREATE INDEX IF NOT EXISTS "Invoice_subscriptionId_idx"
ON "Invoice"("subscriptionId");

CREATE INDEX IF NOT EXISTS "Invoice_status_idx"
ON "Invoice"("status");

-- AddForeignKey: Invoice → Subscription
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'Invoice_subscriptionId_fkey'
    ) THEN
        ALTER TABLE "Invoice"
        ADD CONSTRAINT "Invoice_subscriptionId_fkey"
        FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
