-- Store both the merchant subscription_id and Cashfree's cf_subscription_id.
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "cashfreeSubscriptionId" TEXT;
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "cashfreeCfSubscriptionId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_cashfreeSubscriptionId_key"
  ON "Subscription"("cashfreeSubscriptionId");
CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_cashfreeCfSubscriptionId_key"
  ON "Subscription"("cashfreeCfSubscriptionId");
