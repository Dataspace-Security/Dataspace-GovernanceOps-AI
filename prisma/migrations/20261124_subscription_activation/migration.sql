-- API-03/API-04/API-06 (docs/review/2026-11-22): one-shot, debit-gated
-- billing activation. Additive, idempotent; both columns are null on every
-- existing row, which is the correct reading ("no mandate recorded as
-- activated", "no successful debit yet").
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "activatedMandateId" TEXT;
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "lastDebitPaymentId" TEXT;
