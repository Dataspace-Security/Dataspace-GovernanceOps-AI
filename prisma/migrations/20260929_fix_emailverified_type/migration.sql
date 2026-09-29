-- Fix emailVerified column: TIMESTAMP → BOOLEAN
-- Existing non-null timestamps become true, null stays false
ALTER TABLE "User" ALTER COLUMN "emailVerified" TYPE BOOLEAN USING ("emailVerified" IS NOT NULL);
ALTER TABLE "User" ALTER COLUMN "emailVerified" SET DEFAULT false;
