-- Add trialEndsAt column to Subscription for 15-day signup trial support.
-- null = no trial (existing perpetual grants, Razorpay subscriptions).
-- Idempotent: IF NOT EXISTS guard so re-runs are safe.

ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "trialEndsAt" TIMESTAMP;
