-- DB-06: add orgId FK to Personnel
-- The column already exists; this adds the constraint so offboarding can
-- cascade-delete personnel records safely.
-- Safe because every Personnel row already has an orgId that matches
-- an existing Organization row (enforced by application logic).
ALTER TABLE "Personnel" ADD CONSTRAINT "Personnel_orgId_fkey"
  FOREIGN KEY ("orgId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
