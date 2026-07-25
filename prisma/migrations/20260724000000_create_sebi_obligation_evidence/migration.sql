-- Add missing enum value that exists in schema.prisma but not in production DB
-- (the enum was created in an earlier migration without all current values)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum WHERE enumlabel = 'uploaded'
        AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'EvidenceStatus')
    ) THEN
        ALTER TYPE "EvidenceStatus" ADD VALUE 'uploaded';
    END IF;
END $$;

-- CreateTable: SebiObligationEvidence
-- Re-creates the SEBI obligation evidence table that was defined in schema.prisma
-- before a corresponding migration was committed. Required for plan-mode, evidence
-- uploads and SLA tracking on the SEBI obligation register.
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
