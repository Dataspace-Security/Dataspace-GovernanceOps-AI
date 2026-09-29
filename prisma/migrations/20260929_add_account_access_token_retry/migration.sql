-- Retry: add missing Account.accessToken column
ALTER TABLE "Account" ADD COLUMN IF NOT EXISTS "accessToken" TEXT;
