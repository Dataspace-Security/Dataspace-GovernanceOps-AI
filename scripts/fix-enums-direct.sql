-- Fix all enum mismatches between DB and Prisma schema
-- Uses type recreation (Postgres cannot DROP individual enum values)

-- 1. MaturityLevel: drop L2_defined, L3_established
DO $$
DECLARE
  col record;
BEGIN
  FOR col IN
    SELECT a.attrelid::regclass::text AS tbl, a.attname AS colname
    FROM pg_attribute a
    JOIN pg_type t ON a.atttypid = t.oid
    WHERE t.typname = 'MaturityLevel' AND a.attnum > 0 AND NOT a.attisdropped
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE TEXT USING %I::text', col.tbl, col.colname, col.colname);
  END LOOP;
END $$;
DROP TYPE IF EXISTS "MaturityLevel" CASCADE;
CREATE TYPE "MaturityLevel" AS ENUM ('L1_ad_hoc', 'L2_developing', 'L3_managed', 'L4_measured', 'L5_optimized');
DO $$
DECLARE
  col record;
BEGIN
  FOR col IN
    SELECT a.attrelid::regclass::text AS tbl, a.attname AS colname
    FROM pg_attribute a
    JOIN pg_type t ON a.atttypid = t.oid
    WHERE t.typname = 'MaturityLevel' AND a.attnum > 0 AND NOT a.attisdropped
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE "MaturityLevel" USING %I::text::"MaturityLevel"', col.tbl, col.colname, col.colname);
  END LOOP;
END $$;

-- 2. RiskRating: drop 'critical'
-- CASCADE will drop AssessmentItem - recreate it after
DO $$
DECLARE
  col record;
BEGIN
  FOR col IN
    SELECT a.attrelid::regclass::text AS tbl, a.attname AS colname
    FROM pg_attribute a
    JOIN pg_type t ON a.atttypid = t.oid
    WHERE t.typname = 'RiskRating' AND a.attnum > 0 AND NOT a.attisdropped
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE TEXT USING %I::text', col.tbl, col.colname, col.colname);
  END LOOP;
END $$;
DROP TYPE IF EXISTS "RiskRating" CASCADE;
CREATE TYPE "RiskRating" AS ENUM ('low', 'med', 'high');
DO $$
DECLARE
  col record;
BEGIN
  FOR col IN
    SELECT a.attrelid::regclass::text AS tbl, a.attname AS colname
    FROM pg_attribute a
    JOIN pg_type t ON a.atttypid = t.oid
    WHERE t.typname = 'RiskRating' AND a.attnum > 0 AND NOT a.attisdropped
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE "RiskRating" USING %I::text::"RiskRating"', col.tbl, col.colname, col.colname);
  END LOOP;
END $$;

-- Recreate AssessmentItem (was cascaded by RiskRating drop)
CREATE TABLE IF NOT EXISTS "AssessmentItem" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "orgId" TEXT NOT NULL,
  "frameworkKey" TEXT NOT NULL,
  "controlId" TEXT NOT NULL,
  "status" "ItemStatus" NOT NULL DEFAULT 'not_implemented',
  "riskRating" "RiskRating" NOT NULL DEFAULT 'med',
  "currentState" TEXT,
  "targetState" TEXT,
  "evidenceRequired" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP NOT NULL DEFAULT current_timestamp,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT current_timestamp,
  CONSTRAINT "AssessmentItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "idx_assessmentitem_org" ON "AssessmentItem"("orgId");
CREATE INDEX "idx_assessmentitem_framework" ON "AssessmentItem"("frameworkKey");

-- 3. RemediationStatus: drop 'done', migrate data first
UPDATE "RemediationTask" SET status = 'closed' WHERE status = 'done';
ALTER TABLE "RemediationTask" ALTER COLUMN status TYPE TEXT USING status::text;
DROP TYPE IF EXISTS "RemediationStatus" CASCADE;
CREATE TYPE "RemediationStatus" AS ENUM ('open', 'in_progress', 'blocked', 'closed');
ALTER TABLE "RemediationTask" ALTER COLUMN status TYPE "RemediationStatus" USING status::text::"RemediationStatus";

-- 4. Ensure RegulatoryUpdateAck unique index exists
CREATE UNIQUE INDEX IF NOT EXISTS "uq_regack_org_update" ON "RegulatoryUpdateAck"("orgId", "regulatoryUpdateId");

-- 5. Ensure IncidentStatus has all values
ALTER TYPE "IncidentStatus" ADD VALUE IF NOT EXISTS 'open';
ALTER TYPE "IncidentStatus" ADD VALUE IF NOT EXISTS 'investigating';
ALTER TYPE "IncidentStatus" ADD VALUE IF NOT EXISTS 'contained';
ALTER TYPE "IncidentStatus" ADD VALUE IF NOT EXISTS 'resolved';
ALTER TYPE "IncidentStatus" ADD VALUE IF NOT EXISTS 'closed';

-- 6. Ensure AssignmentKind has all values
ALTER TYPE "AssignmentKind" ADD VALUE IF NOT EXISTS 'assessment';
ALTER TYPE "AssignmentKind" ADD VALUE IF NOT EXISTS 'task';

SELECT 'All enum fixes applied successfully';
