-- Add User.image column required by Auth.js Prisma adapter for OAuth providers
-- (Google, Microsoft sign-in stores the profile picture URL here).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "image" TEXT;

