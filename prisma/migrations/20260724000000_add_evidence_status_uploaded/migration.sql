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
        ALTER TABLE "SebiObligationEvidence"
        ADD CONSTRAINT "SebiObligationEvidence_recordId_fkey"
        FOREIGN KEY ("recordId") REFERENCES "SebiObligationRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

