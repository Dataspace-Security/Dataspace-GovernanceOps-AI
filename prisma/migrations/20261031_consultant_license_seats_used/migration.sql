-- ConsultantLicense.seatsUsed exists in the Prisma schema but never had a
-- migration (20260810_add_seats_used targeted Subscription), so production
-- raised P2022 on every consultant-license query. Idempotent for databases
-- that were created with `prisma db push`.
ALTER TABLE "ConsultantLicense" ADD COLUMN IF NOT EXISTS "seatsUsed" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ConsultantLicense" ALTER COLUMN "seatsTotal" SET DEFAULT 0;
CREATE INDEX IF NOT EXISTS "ConsultantLicense_consultantUserId_idx" ON "ConsultantLicense"("consultantUserId");
