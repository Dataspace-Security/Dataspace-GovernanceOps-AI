-- Add Razorpay plan id columns to Plan model.
-- Set these in the Razorpay dashboard (Plan ? create ? copy the id) to enable
-- auto-renewing subscriptions via razorpay.subscriptions.create. When null,
-- the checkout flow uses one-time orders instead.
ALTER TABLE "Plan"
  ADD COLUMN "razorpayPlanIdMonthly" TEXT,
  ADD COLUMN "razorpayPlanIdAnnual"  TEXT;

