-- Better Auth creates OAuth (Google) account rows with providerId/accountId
-- only; the legacy NextAuth columns must therefore accept NULL.
ALTER TABLE "Account" ALTER COLUMN "type" DROP NOT NULL;
ALTER TABLE "Account" ALTER COLUMN "provider" DROP NOT NULL;
ALTER TABLE "Account" ALTER COLUMN "providerAccountId" DROP NOT NULL;
