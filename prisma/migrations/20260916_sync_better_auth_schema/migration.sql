-- Sync Account model columns with Better Auth expected names
-- Uses @map so Prisma camelCase fields map to our legacy snake_case columns

-- Account: add Better Auth columns that don't exist yet
ALTER TABLE "Account"
  ADD COLUMN IF NOT EXISTS "accountId" TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS "providerId" TEXT,
  ADD COLUMN IF NOT EXISTS "accessTokenExpiresAt" INTEGER,
  ADD COLUMN IF NOT EXISTS "refreshTokenExpiresAt" INTEGER,
  ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS "session_token" TEXT;

-- Make legacy required columns nullable (Better Auth never writes them)
ALTER TABLE "Account" ALTER COLUMN "type" DROP NOT NULL;
ALTER TABLE "Account" ALTER COLUMN "provider" DROP NOT NULL;
ALTER TABLE "Account" ALTER COLUMN "providerAccountId" DROP NOT NULL;

-- Session: add Better Auth columns
ALTER TABLE "Session"
  ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "token" TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS "ipAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "userAgent" TEXT,
  ADD COLUMN IF NOT EXISTS "activeOrganizationId" TEXT,
  ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP DEFAULT NOW();

-- Make legacy required columns nullable (Better Auth never writes them)
ALTER TABLE "Session" ALTER COLUMN "sessionToken" DROP NOT NULL;
ALTER TABLE "Session" ALTER COLUMN "expires" DROP NOT NULL;

-- User: add updatedAt
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP DEFAULT NOW();

-- Organization: add Better Auth columns
ALTER TABLE "Organization"
  ADD COLUMN IF NOT EXISTS "slug" TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS "logo" TEXT,
  ADD COLUMN IF NOT EXISTS "metadata" JSONB,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP DEFAULT NOW();
