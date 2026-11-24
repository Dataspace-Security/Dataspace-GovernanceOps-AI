-- AUTHZ-02 (docs/review/2026-11-22): brute-force counter for short-lived
-- codes. Additive, idempotent — the column does not exist yet.
ALTER TABLE "verification" ADD COLUMN IF NOT EXISTS "attempts" INTEGER NOT NULL DEFAULT 0;
