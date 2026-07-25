-- Step 1: Add 'uploaded' to EvidenceStatus enum.
-- Must be committed in its own transaction before the table can use it as DEFAULT.
DO $$
BEGIN
    ALTER TYPE "EvidenceStatus" ADD VALUE 'uploaded';
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
