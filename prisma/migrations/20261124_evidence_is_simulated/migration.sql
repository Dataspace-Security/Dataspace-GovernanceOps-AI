-- API-14 (docs/review/2026-11-22): mark synthesised connector evidence so it
-- can be excluded from scores and regulator-facing exports. Additive,
-- idempotent; all existing rows are real (default false).
ALTER TABLE "Evidence" ADD COLUMN IF NOT EXISTS "isSimulated" BOOLEAN NOT NULL DEFAULT false;
