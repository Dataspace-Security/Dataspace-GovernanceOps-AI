#!/usr/bin/env node
/**
 * scripts/migrate-and-grant.mjs
 *
 * Runs before the app starts. Must succeed for the app to launch.
 *
 * 1. Apply committed migrations
 * 2. db push (CREATE TABLE IF NOT EXISTS — idempotent)
 * 3. Column additions, renames, enum fixes
 * 4. GRANT privileges to the app user
 *
 * All errors are FATAL — the container will exit non-zero and Coolify
 * will not start the app. No silent failures.
 */

import { execFileSync } from "node:child_process";
import { writeFileSync, unlinkSync, existsSync } from "node:fs";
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
  console.error(
    "[migrate] FATAL: No DATABASE_URL or MIGRATION_DATABASE_URL set.",
  );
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

// ── Step 1: Apply committed migrations ──────────────────────────────
console.log("[migrate] Step 1/4 - applying committed migrations");
run(["migrate", "deploy", ...SCHEMA], { DATABASE_URL: MIGRATION_URL });
console.log("[migrate] Committed migrations applied.\n");

// ── Step 2: db push (creates all missing tables) ────────────────────
// This is the critical step. db push with --accept-data-loss creates
// ALL missing tables from the schema. It uses the privileged connection.
console.log("[migrate] Step 2/4 - syncing schema (db push)");
run(["db", "push", "--accept-data-loss", "--schema", "prisma/schema.prisma"], {
  DATABASE_URL: MIGRATION_URL,
});
console.log("[migrate] Schema synced.\n");

// ── Step 3: Column additions, renames, enum fixes ───────────────────
console.log("[migrate] Step 3/4 - column additions and fixes");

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
runSql(
  'DROP TABLE IF EXISTS "ConsultantLicense" CASCADE;',
  "ConsultantLicense.drop",
);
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

// RemediationStatus enum: rename 'done' → 'closed'
runSql(
  "ALTER TYPE \"RemediationStatus\" ADD VALUE IF NOT EXISTS 'closed';",
  "RemediationStatus.add closed",
);
runSql(
  "UPDATE \"RemediationTask\" SET status = 'closed' WHERE status = 'done';",
  "RemediationTask.data migrate done→closed",
);
runSql(
  `
DO $$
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

// IncidentStatus enum: ensure it exists and convert text column
runSql(
  `
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'IncidentStatus') THEN
    CREATE TYPE "IncidentStatus" AS ENUM ('open', 'investigating', 'contained', 'resolved', 'closed');
  END IF;
END $$;
`,
  "IncidentStatus.ensure enum",
);
runSql(
  `
DO $$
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
  `
DO $$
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

// ── Step 4: GRANT privileges ────────────────────────────────────────
console.log("\n[migrate] Step 4/4 - granting app user access");

let appUser = null;
if (APP_URL) {
  try {
    appUser = new URL(APP_URL).username;
  } catch (err) {
    console.warn(
      `[migrate] WARN: Could not parse app username: ${err.message}`,
    );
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

console.log("[migrate] All done — app container may now start.");
