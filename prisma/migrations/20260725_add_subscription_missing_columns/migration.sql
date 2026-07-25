-- Fix missing columns and tables on production database.
-- The initial migration created Subscription with 'seats' instead of 'seatsUsed'.
-- The schema_sync migration used CREATE TABLE IF NOT EXISTS which does NOT
-- alter existing tables, so columns added after the initial deploy were
-- silently skipped. Additionally, the TaskAssignment table was never created.

-- Step 1: Rename 'seats' → 'seatsUsed' on Subscription (idempotent).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'Subscription' AND column_name = 'seats')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'Subscription' AND column_name = 'seatsUsed') THEN
    ALTER TABLE "Subscription" RENAME COLUMN "seats" TO "seatsUsed";
  END IF;
END $$;

-- Step 2: Ensure AssignmentKind enum exists.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AssignmentKind') THEN
    CREATE TYPE "AssignmentKind" AS ENUM ('assessment', 'task');
  END IF;
END $$;

-- Step 3: Create TaskAssignment table (idempotent).
CREATE TABLE IF NOT EXISTS "TaskAssignment" (
  id          TEXT    NOT NULL DEFAULT gen_random_uuid()::text,
  "orgId"     TEXT    NOT NULL,
  "userId"    TEXT    NOT NULL,
  kind        "AssignmentKind" NOT NULL,
  "refId"     TEXT    NOT NULL,
  "assignedBy" TEXT,
  "dueDate"   TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT "TaskAssignment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_taskassignment_user" ON "TaskAssignment"("userId");
CREATE INDEX IF NOT EXISTS "idx_taskassignment_org" ON "TaskAssignment"("orgId");

-- Step 4: Add FK from TaskAssignment.userId → User.id (idempotent).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'TaskAssignment_userId_fkey'
      AND table_name = 'TaskAssignment'
  ) THEN
    ALTER TABLE "TaskAssignment"
      ADD CONSTRAINT "TaskAssignment_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;
  END IF;
END $$;
