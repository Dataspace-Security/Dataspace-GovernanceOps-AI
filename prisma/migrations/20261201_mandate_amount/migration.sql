-- API-13 (docs/review/2026-11-22): store the mandate recurring amount (paise)
-- on the Subscription so each debit can be validated against the agreed amount.
-- Additive and idempotent; existing rows get null (no mandate recorded yet).
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "mandateAmountPaise" INT;
