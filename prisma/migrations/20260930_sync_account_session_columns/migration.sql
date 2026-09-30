-- Sync Account/Session columns with schema.prisma. Idempotent: production
-- already has these columns, local Docker DBs created via `db push` do not.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='Account' AND column_name='refreshToken')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='Account' AND column_name='refreshtoken') THEN
    ALTER TABLE "Account" RENAME COLUMN "refreshToken" TO "refreshtoken";
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='Account' AND column_name='idToken')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='Account' AND column_name='id_token') THEN
    ALTER TABLE "Account" RENAME COLUMN "idToken" TO "id_token";
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='Account' AND column_name='expiresAt')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='Account' AND column_name='expires_at') THEN
    ALTER TABLE "Account" RENAME COLUMN "expiresAt" TO "expires_at";
  END IF;
END $$;

ALTER TABLE "Account" ADD COLUMN IF NOT EXISTS "type" TEXT;

-- Backfill rows created by Better Auth (which only sets providerId/accountId)
UPDATE "Account" SET
  "type" = COALESCE("type", 'credential'),
  "provider" = COALESCE("provider", "providerId", 'credential'),
  "providerAccountId" = COALESCE("providerAccountId", "accountId", "userId");

ALTER TABLE "Account" ALTER COLUMN "type" SET NOT NULL,
  ALTER COLUMN "provider" SET NOT NULL,
  ALTER COLUMN "providerAccountId" SET NOT NULL;

ALTER TABLE "Session" DROP COLUMN IF EXISTS "expiresAt";
