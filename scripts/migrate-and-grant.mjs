#!/usr/bin/env node
/**
 * scripts/migrate-and-grant.mjs
 *
 * Runs before the app starts. Exits non-zero on failure → Coolify blocks app launch.
 *
 * Steps:
 *   1. Migrate enums that db push can't handle (rename values, drop old)
 *   2. Apply committed migrations (prisma migrate deploy)
 *   3. db push — creates ALL missing tables from schema
 *   4. Column additions, renames that db push misses
 *   5. Drop+recreate tables that need fresh shape
 *   6. GRANT privileges to the app user
 *   7. Verify: count tables vs schema models
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let PRISMA = ["node_modules/prisma/build/index.js"];
if (!existsSync(PRISMA[0]) && existsSync("node_modules/.bin/prisma")) {
  PRISMA = ["node_modules/.bin/prisma"];
}

const SCHEMA = ["--schema", "prisma/schema.prisma"];
const MIGRATION_URL =
  process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
const APP_URL = process.env.DATABASE_URL;

if (!MIGRATION_URL) {
  console.error("[migrate] FATAL: No DATABASE_URL or MIGRATION_DATABASE_URL set.");
  process.exit(1);
}

function run(args, env = {}) {
  execFileSync(process.execPath, [...PRISMA, ...args], {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
}

function runSql(sql, label) {
  const tmp = join(
    tmpdir(),
    `migrate-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.sql`,
  );
  writeFileSync(tmp, sql);
  try {
    run(["db", "execute", "--file", tmp, ...SCHEMA], {
      DATABASE_URL: MIGRATION_URL,
    });
    console.log(`[migrate] OK: ${label}`);
  } finally {
    try {
      unlinkSync(tmp);
    } catch {}
  }
}

function countSchemaModels() {
  const schema = join(process.cwd(), "prisma", "schema.prisma");
  const content = readFileSync(schema, "utf-8");
  const matches = content.match(/^model\s+\w+/gm);
  return matches ? matches.length : 0;
}

// ── Step 1: Migrate enums that db push can't handle ─────────────────
console.log("\n[migrate] Step 1/7 - migrating enums");

// MaturityLevel: DB has L2_defined/L3_established, schema expects L2_developing/L3_managed
runSql(
  `DO $$
DECLARE
  old_vals text[] := array['L2_defined','L3_established'];
  new_vals text[] := array['L2_developing','L3_managed'];
  new_enum text[];
BEGIN
  SELECT array_agg(e.enumlabel ORDER BY e.enumsortorder) INTO new_enum
    FROM pg_enum e WHERE e.enumty = 'MaturityLevel'::regtype;
  IF new_enum IS NULL THEN RETURN; END IF;

  -- Add new values if missing
  FOR i IN 1..2 LOOP
    IF NOT (new_vals[i] = ANY(new_enum)) THEN
      EXECUTE format('ALTER TYPE "MaturityLevel" ADD VALUE %L', new_vals[i]);
    END IF;
  END LOOP;

  -- Migrate data
  UPDATE "MaturityResult" SET "maturityLevel" = 'L2_developing' WHERE "maturityLevel" = 'L2_defined';
  UPDATE "MaturityResult" SET "maturityLevel" = 'L3_managed' WHERE "maturityLevel" = 'L3_established';

  -- Drop old values (requires recreating the enum in Postgres)
  IF EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = ANY(old_vals) AND enumty = 'MaturityLevel'::regtype)
     AND NOT EXISTS (SELECT 1 FROM "MaturityResult" WHERE "maturityLevel" = ANY(old_vals)) THEN
    EXECUTE 'CREATE TYPE "MaturityLevel_new" AS ENUM (''L1_ad_hoc'', ''L2_developing'', ''L3_managed'', ''L4_measured'', ''L5_optimized'')';
    EXECUTE 'ALTER TABLE "MaturityResult" ALTER COLUMN "maturityLevel" TYPE "MaturityLevel_new" USING "maturityLevel"::text::"MaturityLevel_new"';
    EXECUTE 'DROP TYPE "MaturityLevel"';
    EXECUTE 'ALTER TYPE "MaturityLevel_new" RENAME TO "MaturityLevel"';
  END IF;
END $$;
`,
  "MaturityLevel: rename L2_defined/L3_established → L2_developing/L3_managed",
);

// RemediationStatus: add 'closed', migrate 'done' → 'closed'
runSql(
  "ALTER TYPE \"RemediationStatus\" ADD VALUE IF NOT EXISTS 'closed';",
  "RemediationStatus.add closed",
);
runSql(
  'UPDATE "RemediationTask" SET status = \'closed\' WHERE status = \'done\';',
  "RemediationTask.data migrate done→closed",
);
runSql(
  `DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'done' AND enumty = 'RemediationStatus'::regtype)
     AND NOT EXISTS (SELECT 1 FROM "RemediationTask" WHERE status = 'done') THEN
    EXECUTE 'CREATE TYPE "RemediationStatus_new" AS ENUM (''open'', ''in_progress'', ''blocked'', ''closed'')';
    EXECUTE 'ALTER TABLE "RemediationTask" ALTER COLUMN status TYPE "RemediationStatus_new" USING status::text::"RemediationStatus_new"';
    EXECUTE 'DROP TYPE "RemediationStatus"';
    EXECUTE 'ALTER TYPE "RemediationStatus_new" RENAME TO "RemediationStatus"';
  END IF;
END $$;
`,
  "RemediationStatus.drop done",
);

// Ensure IncidentStatus enum exists
runSql(
  `DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'IncidentStatus') THEN
    CREATE TYPE "IncidentStatus" AS ENUM ('open', 'investigating', 'contained', 'resolved', 'closed');
  END IF;
END $$;
`,
  "IncidentStatus.ensure enum",
);

// Ensure AssignmentKind enum exists
runSql(
  `DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AssignmentKind') THEN
    CREATE TYPE "AssignmentKind" AS ENUM ('assessment', 'task');
  END IF;
END $$;
`,
  "AssignmentKind.ensure enum",
);

// ── Step 2: Apply committed migrations ──────────────────────────────
console.log("\n[migrate] Step 2/7 - prisma migrate deploy");
try {
  run(["migrate", "deploy", ...SCHEMA], { DATABASE_URL: MIGRATION_URL });
  console.log("[migrate] Committed migrations applied.\n");
} catch (err) {
  console.error("[migrate] ERROR: migrate deploy failed — aborting.", err.message || err);
  process.exit(1);
}

// ── Step 3: db push (creates all missing tables) ────────────────────
console.log("\n[migrate] Step 3/7 - schema drift sync (db push)");
try {
  run(["db", "push", "--accept-data-loss", "--schema", "prisma/schema.prisma"], {
    DATABASE_URL: MIGRATION_URL,
  });
  console.log("[migrate] Schema drift synced.\n");
} catch (err) {
  console.error(
    "[migrate] FATAL: db push failed — schema tables missing.",
    err.message || err,
  );
  process.exit(1);
}

// ── Step 4: Column additions, renames, enum fixes ───────────────────
console.log("\n[migrate] Step 4/7 - column additions and fixes");

// AssessmentScope: add missing columns
runSql(
  'ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "departments" TEXT[];',
  "AssessmentScope.departments",
);
runSql(
  'ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "dataCategories" TEXT[];',
  "AssessmentScope.dataCategories",
);
runSql(
  'ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "processingActivities" TEXT[];',
  "AssessmentScope.processingActivities",
);
runSql(
  'ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "thirdPartyTypes" TEXT[];',
  "AssessmentScope.thirdPartyTypes",
);

// RemediationTask: add new columns
runSql(
  'ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "orgId" TEXT NOT NULL DEFAULT \'\';',
  "RemediationTask.orgId",
);
runSql(
  'ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT \'Untitled\';',
  "RemediationTask.title",
);
runSql(
  'ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "description" TEXT;',
  "RemediationTask.description",
);
runSql(
  'ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP;',
  "RemediationTask.closedAt",
);
runSql(
  'ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "evidenceId" TEXT;',
  "RemediationTask.evidenceId",
);
runSql(
  'ALTER TABLE "RemediationTask" ALTER COLUMN "orgId" DROP DEFAULT;',
  "RemediationTask.orgId drop default",
);
runSql(
  'ALTER TABLE "RemediationTask" ALTER COLUMN "title" DROP DEFAULT;',
  "RemediationTask.title drop default",
);
runSql(
  'ALTER TABLE "RemediationTask" RENAME COLUMN "ownerUserId" TO "assignedToUserId";',
  "RemediationTask.rename ownerUserId → assignedToUserId",
);
runSql(
  'ALTER TABLE "RemediationTask" DROP COLUMN IF EXISTS "note";',
  "RemediationTask.drop note",
);

// User
runSql(
  'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "termsAcceptedAt" TIMESTAMP;',
  "User.termsAcceptedAt",
);

// Subscription: rename seatsUsed → seats, add columns
runSql(
  'ALTER TABLE "Subscription" RENAME COLUMN "seatsUsed" TO "seats";',
  "Subscription.rename seatsUsed → seats",
);
runSql(
  'ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "billingCycle" TEXT DEFAULT \'monthly\';',
  "Subscription.billingCycle",
);
runSql(
  'ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "compExpiresAt" TIMESTAMP;',
  "Subscription.compExpiresAt",
);
runSql(
  'ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "razorpaySubscriptionId" TEXT;',
  "Subscription.razorpaySubscriptionId",
);

// Payment
runSql(
  'ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "paymentEventId" TEXT;',
  "Payment.paymentEventId",
);

// ConsultantLicense: drop + recreate with correct shape
runSql('DROP TABLE IF EXISTS "ConsultantLicense" CASCADE;', "ConsultantLicense.drop");
runSql(
  `
CREATE TABLE "ConsultantLicense" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "consultantUserId" TEXT NOT NULL,
  "frameworkKey" TEXT NOT NULL,
  "seatsTotal" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP NOT NULL DEFAULT current_timestamp,
  CONSTRAINT "ConsultantLicense_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ConsultantLicense_consultant_fw_key"
  ON "ConsultantLicense"("consultantUserId", "frameworkKey");
`,
  "ConsultantLicense.create",
);

// TaskAssignment: drop + recreate
runSql('DROP TABLE IF EXISTS "TaskAssignment" CASCADE;', "TaskAssignment.drop");
runSql(
  `
CREATE TABLE "TaskAssignment" (
  id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "orgId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  kind "AssignmentKind" NOT NULL,
  "refId" TEXT NOT NULL,
  "assignedBy" TEXT,
  "dueDate" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT current_timestamp,
  CONSTRAINT "TaskAssignment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "idx_taskassignment_user" ON "TaskAssignment"("userId");
CREATE INDEX "idx_taskassignment_org" ON "TaskAssignment"("orgId");
`,
  "TaskAssignment.create",
);

// PaymentEvent: drop + recreate
runSql('DROP TABLE IF EXISTS "PaymentEvent" CASCADE;', "PaymentEvent.drop");
runSql(
  `
CREATE TABLE "PaymentEvent" (
  id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "paymentId" TEXT NOT NULL,
  "razorpayEventId" TEXT NOT NULL,
  type TEXT NOT NULL,
  data JSONB NOT NULL,
  "receivedAt" TIMESTAMP NOT NULL DEFAULT current_timestamp,
  processed BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PaymentEvent_razorpayEventId_key"
  ON "PaymentEvent"("razorpayEventId");
CREATE INDEX "idx_paymentevent_payment" ON "PaymentEvent"("paymentId");
`,
  "PaymentEvent.create",
);

// FrameworkEntitlement
runSql(
  `
CREATE TABLE IF NOT EXISTS "FrameworkEntitlement" (
  id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "orgId" TEXT NOT NULL,
  "frameworkKey" TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'purchase',
  status TEXT NOT NULL DEFAULT 'active',
  "expiresAt" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT current_timestamp,
  CONSTRAINT "FrameworkEntitlement_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FrameworkEntitlement_org_fw_key"
  ON "FrameworkEntitlement"("orgId", "frameworkKey");
CREATE INDEX IF NOT EXISTS "idx_frameworkentitlement_org" ON "FrameworkEntitlement"("orgId");
`,
  "FrameworkEntitlement.create",
);

// Incident: convert status from text to enum
runSql(
  `DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'Incident' AND column_name = 'status' AND data_type = 'text')
     AND EXISTS (SELECT 1 FROM pg_type WHERE typname = 'IncidentStatus') THEN
    ALTER TABLE "Incident" ALTER COLUMN status TYPE "IncidentStatus" USING status::text::"IncidentStatus";
  END IF;
END $$;
`,
  "Incident.status convert text → enum",
);

// RegulatoryUpdateAck: rename regulatoryUpdateId → updateId
runSql(
  `DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'RegulatoryUpdateAck' AND column_name = 'regulatoryUpdateId')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_name = 'RegulatoryUpdateAck' AND column_name = 'updateId') THEN
    ALTER TABLE "RegulatoryUpdateAck" RENAME COLUMN "regulatoryUpdateId" TO "updateId";
  END IF;
END $$;
`,
  "RegulatoryUpdateAck.rename regulatoryUpdateId → updateId",
);

// ── Step 5: Drop + recreate tables that need fresh shape ────────────
console.log("\n[migrate] Step 5/7 - recreating tables with correct shape");

// MaturityResult (depends on MaturityLevel enum which was fixed in Step 1)
runSql(
  `
CREATE TABLE IF NOT EXISTS "MaturityResult" (
  id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  assessmentId TEXT NOT NULL UNIQUE,
  currentLevel "MaturityLevel" NOT NULL,
  targetLevel "MaturityLevel" NOT NULL,
  byDimension JSONB NOT NULL,
  "estimatedEffortMonths" INTEGER,
  CONSTRAINT "MaturityResult_pkey" PRIMARY KEY ("id")
);
`,
  "table: MaturityResult",
);

// ── Step 6: GRANT privileges ────────────────────────────────────────
console.log("\n[migrate] Step 6/7 - granting app user access");

let appUser = null;
if (APP_URL) {
  try {
    appUser = new URL(APP_URL).username;
  } catch (err) {
    console.warn(`[migrate] WARN: Could not parse app username: ${err.message}`);
  }
}

if (appUser) {
  const grantSql = `
GRANT USAGE ON SCHEMA public TO "${appUser}";
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO "${appUser}";
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO "${appUser}";
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO "${appUser}";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO "${appUser}";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO "${appUser}";
`.trim();

  const tmp = join("/tmp", `grant-${Date.now()}.sql`);
  writeFileSync(tmp, grantSql);
  run(["db", "execute", "--file", tmp, ...SCHEMA], {
    DATABASE_URL: MIGRATION_URL,
  });
  try {
    unlinkSync(tmp);
  } catch {}
  console.log(`[migrate] App user '${appUser}' has DML access.\n`);
} else {
  console.warn("[migrate] WARN: No app user parsed — skipping GRANTs.\n");
}

// ── Step 7: Verify ──────────────────────────────────────────────────
console.log("\n[migrate] Step 7/7 - verifying schema");

const expectedModels = countSchemaModels();
const verifySql = `
SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename NOT LIKE '_prisma%';
`;

const result = execFileSync(process.execPath, [
    ...PRISMA,
    "db",
    "execute",
    "--stdin",
    ...SCHEMA,
  ], {
    input: verifySql,
    encoding: "utf-8",
    env: { ...process.env, DATABASE_URL: MIGRATION_URL },
  });

const tableCount = parseInt(result.trim()) || 0;
const missing = expectedModels - tableCount;

if (missing > 0) {
  console.error(
    `[migrate] FATAL: Schema incomplete — ${tableCount} tables found, ${expectedModels} expected (${missing} missing).`,
  );
  process.exit(1);
}

console.log(
  `[migrate] VERIFIED: ${tableCount} tables present (matches ${expectedModels} schema models).`,
);
console.log("[migrate] All done — app container may now start.");
