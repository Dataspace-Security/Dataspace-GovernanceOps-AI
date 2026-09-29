-- Better Auth's verification store.
--
-- The VerificationToken model previously carried @@map("verification"), which
-- pointed Prisma at a table that was never created — every query through that
-- model failed, and Better Auth additionally could not find a `verification`
-- model at all (it resolves `prisma.verification`). VerificationToken now maps
-- back to its real table and Better Auth gets this dedicated one.

CREATE TABLE IF NOT EXISTS "verification" (
  "id"         TEXT NOT NULL,
  "identifier" TEXT NOT NULL,
  "value"      TEXT NOT NULL,
  "expiresAt"  TIMESTAMP(3) NOT NULL,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL,
  CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "verification_identifier_idx"
  ON "verification" ("identifier");

-- Account."expires" is declared in the Prisma schema but was never created by
-- any migration, so every Account query failed on the missing column. Nullable
-- and additive — no existing data is touched.
ALTER TABLE "Account" ADD COLUMN IF NOT EXISTS "expires" TIMESTAMP(3);

-- User."emailVerified" is a NextAuth-style nullable timestamp; Better Auth
-- models it as a boolean, so Prisma fails with "Could not convert value ... to
-- type Boolean" on every User read.
--
-- Done as rename + add rather than an in-place type change, so nothing is
-- dropped and no value is discarded: the original timestamps survive as
-- "emailVerifiedAt" and the new boolean is derived from them. Reversible by
-- dropping the boolean and renaming back.
--
-- (`prisma migrate diff` instead proposes DROP COLUMN + ADD COLUMN, which
-- would silently reset every existing user to unverified.)
ALTER TABLE "User" RENAME COLUMN "emailVerified" TO "emailVerifiedAt";

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "emailVerified" BOOLEAN NOT NULL DEFAULT false;

UPDATE "User" SET "emailVerified" = ("emailVerifiedAt" IS NOT NULL);
