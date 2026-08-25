-- AlterTable: add pendingPlanKey (nullable) to Subscription
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "pendingPlanKey" TEXT;
