-- API-05 (docs/review/2026-11-22): track the pending-replacement Cashfree
-- mandate so the old mandate can be cancelled only after the new one is confirmed.
-- Additive and idempotent; existing rows get null.
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "previousCashfreeSubscriptionId" TEXT;
