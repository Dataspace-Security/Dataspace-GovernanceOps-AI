-- 1. Explicit "answered" state for checklist items.
--    Every item defaults to not_implemented, so an untouched assessment was
--    indistinguishable from one answered negatively. answeredAt is stamped the
--    first time a person records a status. Backfill: anything that is not the
--    default status was clearly answered.
ALTER TABLE "AssessmentItem" ADD COLUMN IF NOT EXISTS "answeredAt" TIMESTAMP(3);
UPDATE "AssessmentItem" SET "answeredAt" = CURRENT_TIMESTAMP
WHERE "answeredAt" IS NULL AND "status" <> 'not_implemented';

-- 2. DPDP Act sections that impose no duty on a Data Fiduciary (processing by
--    the State, exemptions, voluntary undertaking, penalties, offences, appeals,
--    tribunal, miscellaneous, rule-making, directions, transitional, repeal)
--    are informational. They are kept in the catalog for reference but are not
--    applicable by default, so they no longer inflate the question count,
--    depress readiness, or generate "Implement Repeal (S30)" tasks.
UPDATE "AssessmentItem" ai
SET "applicable" = false,
    "applicabilityReason" = COALESCE(ai."applicabilityReason",
      'Informational section of the Act — not a Data Fiduciary duty')
FROM "UniversalControl" uc
WHERE ai."universalControlId" = uc.id
  AND uc.code IN (
    'DPDP-S18','DPDP-S20','DPDP-S21','DPDP-S22','DPDP-S23','DPDP-S24',
    'DPDP-S25','DPDP-S26','DPDP-S27','DPDP-S28','DPDP-S29','DPDP-S30'
  )
  AND ai."applicable" = true;
