-- Add seatsUsed column to Subscription table
-- This column tracks how many seats are currently in use by the org
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "seatsUsed" INTEGER NOT NULL DEFAULT 1;
