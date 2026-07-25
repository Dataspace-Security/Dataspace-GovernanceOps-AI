-- Ensure TaskAssignment table exists (idempotent).
-- This table is missing from the initial migration and causes P2021 errors.

-- Create the enum first (idempotent).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AssignmentKind') THEN
    CREATE TYPE "AssignmentKind" AS ENUM ('assessment', 'task');
  END IF;
END $$;

-- Create the table (idempotent).
CREATE TABLE IF NOT EXISTS "TaskAssignment" (
  id           TEXT    NOT NULL DEFAULT gen_random_uuid()::text,
  "orgId"      TEXT    NOT NULL,
  "userId"     TEXT    NOT NULL,
  kind         "AssignmentKind" NOT NULL,
  "refId"      TEXT    NOT NULL,
  "assignedBy" TEXT,
  "dueDate"    TIMESTAMP,
  "createdAt"  TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT "TaskAssignment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_taskassignment_user" ON "TaskAssignment"("userId");
CREATE INDEX IF NOT EXISTS "idx_taskassignment_org" ON "TaskAssignment"("orgId");
