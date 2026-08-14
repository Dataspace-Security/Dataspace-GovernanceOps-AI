-- Remove the consultant plan: delete its row first, then remove the enum value.
-- Requires a two-step enum migration because PostgreSQL doesn't support
-- direct DROP VALUE on enums used by active columns.

-- Step 1: Remove the consultant plan row.
DELETE FROM "Plan" WHERE "key" = 'consultant';

-- Step 2: Remove 'consultant' from the PlanKey enum.
-- PostgreSQL requires creating a replacement type and swapping.
DO $$
BEGIN
  -- Create new enum type without 'consultant'.
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'PlanKey_new'
  ) THEN
    CREATE TYPE "PlanKey_new" AS ENUM ('free', 'starter', 'professional', 'enterprise');
  END IF;
END $$;

-- Swap the column to use the new enum type.
ALTER TABLE "Plan" ALTER COLUMN "key" TYPE "PlanKey_new"
  USING ("key"::text::"PlanKey_new");

-- Update the Subscription foreign-key reference.
ALTER TABLE "Subscription" ALTER COLUMN "planKey" TYPE "PlanKey_new"
  USING ("planKey"::text::"PlanKey_new");

-- Drop the old enum type and rename the new one.
DROP TYPE "PlanKey";
ALTER TYPE "PlanKey_new" RENAME TO "PlanKey";
