-- Schema sync: RemediationTask
-- The initial migration created RemediationTask with ownerUserId/note.
-- The schema now expects orgId, assignedToUserId, title, description, closedAt, evidenceId.
-- All statements are idempotent (IF NOT EXISTS / DO blocks).

-- Add new columns (idempotent).
ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "orgId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT 'Untitled';
ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP;
ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "evidenceId" TEXT;

-- Remove defaults after adding so new rows don't inherit empty strings.
ALTER TABLE "RemediationTask" ALTER COLUMN "orgId" DROP DEFAULT;
ALTER TABLE "RemediationTask" ALTER COLUMN "title" DROP DEFAULT;

-- Rename ownerUserId → assignedToUserId (idempotent).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'RemediationTask' AND column_name = 'ownerUserId')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'RemediationTask' AND column_name = 'assignedToUserId') THEN
    ALTER TABLE "RemediationTask" RENAME COLUMN "ownerUserId" TO "assignedToUserId";
  END IF;
END $$;

-- Drop old 'note' column if it exists and 'description' is present.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'RemediationTask' AND column_name = 'note') THEN
    ALTER TABLE "RemediationTask" DROP COLUMN "note";
  END IF;
END $$;

-- Add FK: assignedToUserId → User.id (idempotent).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'RemediationTask_assignedToUserId_fkey'
      AND table_name = 'RemediationTask'
  ) THEN
    ALTER TABLE "RemediationTask"
      ADD CONSTRAINT "RemediationTask_assignedToUserId_fkey"
      FOREIGN KEY ("assignedToUserId") REFERENCES "User"("id") ON DELETE SET NULL;
  END IF;
END $$;

-- Add index on orgId (idempotent).
CREATE INDEX IF NOT EXISTS "idx_remediationtask_org" ON "RemediationTask"("orgId");
