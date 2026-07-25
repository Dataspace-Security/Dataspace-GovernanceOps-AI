-- CreateTable: SebiObligationRecord
-- This table was added to schema before its migration existed. Create it here
-- before the dependent evidence table so deploys can succeed on a fresh DB.
CREATE TABLE IF NOT EXISTS "SebiObligationRecord" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "obligationKey" TEXT NOT NULL,
    "lastCompletedAt" TIMESTAMP(3),
    "owner" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SebiObligationRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SebiObligationRecord_orgId_obligationKey_key"
ON "SebiObligationRecord"("orgId", "obligationKey");
CREATE INDEX IF NOT EXISTS "SebiObligationRecord_orgId_idx" ON "SebiObligationRecord"("orgId");

-- CreateTable: SebiObligationEvidence
-- The 'uploaded' enum value is added by the deploy script (Step 0) before this
-- migration runs, because ALTER TYPE ADD VALUE cannot run inside a transaction.
CREATE TABLE IF NOT EXISTS "SebiObligationEvidence" (
    "id" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "kind" "EvidenceKind" NOT NULL,
    "fileUrl" TEXT,
    "url" TEXT,
    "fileName" TEXT,
    "note" TEXT,
    "status" "EvidenceStatus" NOT NULL DEFAULT 'uploaded',
    "uploadedBy" TEXT,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SebiObligationEvidence_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SebiObligationEvidence_recordId_idx" ON "SebiObligationEvidence"("recordId");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'SebiObligationEvidence_recordId_fkey'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE c.relname = 'SebiObligationRecord' AND n.nspname = current_schema()
        ) THEN
            RAISE EXCEPTION 'required table SebiObligationRecord does not exist';
        END IF;
        ALTER TABLE "SebiObligationEvidence"
        ADD CONSTRAINT "SebiObligationEvidence_recordId_fkey"
        FOREIGN KEY ("recordId") REFERENCES "SebiObligationRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
