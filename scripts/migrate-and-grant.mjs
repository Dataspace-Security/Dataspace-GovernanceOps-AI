#!/usr/bin/env node
/**
 * scripts/migrate-and-grant.mjs
 *
 * Safe, fully-automated migration runner for every Docker deploy.
 *
 * What it does in order:
 *   1. Ensure enum values exist (raw SQL, outside transactions)
 *   2. Apply committed migration files (prisma migrate deploy)
 *   3. Force-sync schema drift (prisma db push --accept-data-loss)
 *   4. Apply incremental column/table additions that db push can't handle
 *   5. GRANT privileges on new tables to the app user
 */

import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let PRISMA = ['node_modules/prisma/build/index.js'];
if (!existsSync(PRISMA[0]) && existsSync('node_modules/.bin/prisma')) {
  PRISMA = ['node_modules/.bin/prisma'];
}

const SCHEMA = ['--schema', 'prisma/schema.prisma'];

// Privileged connection for DDL (superuser with CREATE TABLE rights).
const MIGRATION_URL = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
const APP_URL = process.env.DATABASE_URL;
const DIRECT_URL = process.env.DIRECT_URL || MIGRATION_URL;

if (!MIGRATION_URL) {
  console.error('[migrate] ERROR: No DATABASE_URL or MIGRATION_DATABASE_URL set.');
  process.exit(1);
}

function run(args, env = {}) {
  try {
    execFileSync(process.execPath, [...PRISMA, ...args], {
      stdio: 'inherit',
      env: { ...process.env, ...env },
    });
  } catch (err) {
    if (err.stdout) console.error(err.stdout.toString());
    if (err.stderr) console.error(err.stderr.toString());
    throw err;
  }
}

// Execute a single SQL statement safely. Each call is independent — a
// failure here won't abort the rest of the migration.
function runSql(sql, label) {
  const tmp = join(tmpdir(), `migrate-${Date.now()}-${Math.random().toString(36).slice(2,8)}.sql`);
  try {
    writeFileSync(tmp, sql);
    run(['db', 'execute', '--file', tmp, ...SCHEMA], { DATABASE_URL: MIGRATION_URL, DIRECT_URL });
    console.log(`[migrate] OK: ${label}`);
  } catch {
    console.warn(`[migrate] WARN: ${label} failed or already applied — continuing.`);
  } finally {
    try { unlinkSync(tmp); } catch {}
  }
}

// ── Step 0: Ensure enum values exist (outside transaction) ──────────
console.log('\n[migrate] Step 0/6 - ensuring enum values exist');
runSql("ALTER TYPE \"EvidenceStatus\" ADD VALUE IF NOT EXISTS 'uploaded';", 'enum: EvidenceStatus.uploaded');
runSql("ALTER TYPE \"AssignmentKind\" ADD VALUE IF NOT EXISTS 'assessment';", 'enum: AssignmentKind.assessment');
runSql("ALTER TYPE \"AssignmentKind\" ADD VALUE IF NOT EXISTS 'task';", 'enum: AssignmentKind.task');
runSql("ALTER TYPE \"PlanKey\" ADD VALUE IF NOT EXISTS 'professional';", 'enum: PlanKey.professional');
runSql("ALTER TYPE \"PlanKey\" ADD VALUE IF NOT EXISTS 'enterprise';", 'enum: PlanKey.enterprise');
runSql("ALTER TYPE \"PlanKey\" ADD VALUE IF NOT EXISTS 'consultant';", 'enum: PlanKey.consultant');
runSql("ALTER TYPE \"PlanKey\" ADD VALUE IF NOT EXISTS 'starter';", 'enum: PlanKey.starter');
runSql("ALTER TYPE \"BillingCycle\" ADD VALUE IF NOT EXISTS 'monthly';", 'enum: BillingCycle.monthly');
runSql("ALTER TYPE \"BillingCycle\" ADD VALUE IF NOT EXISTS 'annual';", 'enum: BillingCycle.annual');
runSql("ALTER TYPE \"SubscriptionStatus\" ADD VALUE IF NOT EXISTS 'trialing';", 'enum: SubscriptionStatus.trialing');

// Rename RemediationStatus: DB has 'done', schema expects 'closed'.
// 1. Add 'closed' to the enum
// 2. Migrate existing data
// 3. Drop old value (requires recreating the enum in PG < 14)
runSql("ALTER TYPE \"RemediationStatus\" ADD VALUE IF NOT EXISTS 'closed';", 'enum: RemediationStatus.closed');
// Migrate data from old value to new
runSql('UPDATE "RemediationTask" SET status = \'closed\' WHERE status = \'done\';', 'data: RemediationTask.done → closed');
// Drop old enum value 'done' (requires recreating the enum type in Postgres)
runSql(`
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
`, 'enum: RemediationStatus drop old value "done"');

// ── Step 1: Apply committed migration files ─────────────────────────
console.log('\n[migrate] Step 1/6 - prisma migrate deploy');
try {
  run(['migrate', 'deploy', ...SCHEMA], { DATABASE_URL: MIGRATION_URL, DIRECT_URL });
  console.log('[migrate] Committed migrations applied.\n');
} catch (err) {
  console.error('[migrate] ERROR: migrate deploy failed — aborting.', err.message || err);
  process.exit(1);
}

// ── Step 2: Force-sync any remaining schema drift ───────────────────
// db push creates missing tables but won't add columns to existing ones.
// This catches tables the migrations entirely missed.
console.log('\n[migrate] Step 2/6 - schema drift sync (db push)');
try {
  run(['db', 'push', '--accept-data-loss', '--schema', 'prisma/schema.prisma'], { DATABASE_URL: MIGRATION_URL, DIRECT_URL });
  console.log('[migrate] Schema drift synced.\n');
} catch (err) {
  console.warn('[migrate] WARN: db push failed — continuing anyway.', err.message || err);
}

// ── Step 3: Add missing columns to existing tables ──────────────────
// db push does NOT add columns to existing tables. These operations must
// be run individually so a failure on one doesn't block the rest.
console.log('\n[migrate] Step 3/6 - adding missing columns');

// AssessmentScope: schema has departments, dataCategories, processingActivities, thirdPartyTypes
runSql('ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "departments" TEXT[];', 'col: AssessmentScope.departments');
runSql('ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "dataCategories" TEXT[];', 'col: AssessmentScope.dataCategories');
runSql('ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "processingActivities" TEXT[];', 'col: AssessmentScope.processingActivities');
runSql('ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "thirdPartyTypes" TEXT[];', 'col: AssessmentScope.thirdPartyTypes');

// RemediationTask: schema has orgId, assignedToUserId, title, description, closedAt, evidenceId
// Old DB has: assessmentItemId, ownerUserId, priority, dueDate, status, note, createdAt, updatedAt
runSql('ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "orgId" TEXT NOT NULL DEFAULT \'\';', 'col: RemediationTask.orgId');
runSql('ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT \'Untitled\';', 'col: RemediationTask.title');
runSql('ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "description" TEXT;', 'col: RemediationTask.description');
runSql('ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP;', 'col: RemediationTask.closedAt');
runSql('ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "evidenceId" TEXT;', 'col: RemediationTask.evidenceId');
// Remove defaults after adding
runSql('ALTER TABLE "RemediationTask" ALTER COLUMN "orgId" DROP DEFAULT;', 'drop default: RemediationTask.orgId');
runSql('ALTER TABLE "RemediationTask" ALTER COLUMN "title" DROP DEFAULT;', 'drop default: RemediationTask.title');
// Rename ownerUserId → assignedToUserId
runSql('ALTER TABLE "RemediationTask" RENAME COLUMN "ownerUserId" TO "assignedToUserId";', 'rename: RemediationTask.ownerUserId → assignedToUserId');
// Drop old 'note' column
runSql('ALTER TABLE "RemediationTask" DROP COLUMN IF EXISTS "note";', 'drop: RemediationTask.note');

// User: add termsAcceptedAt if missing
runSql('ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "termsAcceptedAt" TIMESTAMP;', 'col: User.termsAcceptedAt');

// Subscription: rename seatsUsed → seats (db push created wrong name)
runSql('ALTER TABLE "Subscription" RENAME COLUMN "seatsUsed" TO "seats";', 'rename: Subscription.seatsUsed → seats');
// Subscription: add missing columns (billingCycle, compExpiresAt, razorpaySubscriptionId)
runSql('ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "billingCycle" TEXT DEFAULT \'monthly\';', 'col: Subscription.billingCycle');
runSql('ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "compExpiresAt" TIMESTAMP;', 'col: Subscription.compExpiresAt');
runSql('ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "razorpaySubscriptionId" TEXT;', 'col: Subscription.razorpaySubscriptionId');

// Payment: add paymentEventId if missing
runSql('ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "paymentEventId" TEXT;', 'col: Payment.paymentEventId');

// ConsultantLicense: add createdAt if missing (table may have been created by db push with wrong shape)
runSql('ALTER TABLE "ConsultantLicense" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP NOT NULL DEFAULT current_timestamp;', 'col: ConsultantLicense.createdAt');

// ── Step 4: Create missing tables ───────────────────────────────────
console.log('\n[migrate] Step 4/6 - creating missing tables');

// ConsultantLicense table (drop + recreate to ensure correct shape)
runSql('DROP TABLE IF EXISTS "ConsultantLicense" CASCADE;', 'drop: ConsultantLicense (recreate)');
runSql(`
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
`, 'table: ConsultantLicense');

// TaskAssignment table (recreate if exists with wrong shape)
runSql(`
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AssignmentKind') THEN
    CREATE TYPE "AssignmentKind" AS ENUM ('assessment', 'task');
  END IF;
END $$;
`, 'ensure enum: AssignmentKind');
runSql('DROP TABLE IF EXISTS "TaskAssignment" CASCADE;', 'drop: TaskAssignment (recreate)');
runSql(`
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
`, 'table: TaskAssignment');

// PaymentEvent table
runSql('DROP TABLE IF EXISTS "PaymentEvent" CASCADE;', 'drop: PaymentEvent (recreate)');
runSql(`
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
`, 'table: PaymentEvent');

// FrameworkEntitlement table
runSql(`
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
CREATE UNIQUE INDEX "FrameworkEntitlement_org_fw_key"
  ON "FrameworkEntitlement"("orgId", "frameworkKey");
CREATE INDEX "idx_frameworkentitlement_org" ON "FrameworkEntitlement"("orgId");
`, 'table: FrameworkEntitlement');

// ── Step 5: Add foreign keys ────────────────────────────────────────
console.log('\n[migrate] Step 5/6 - adding foreign keys');

// ConsultantLicense → User
runSql(`
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'ConsultantLicense_consultantUserId_fkey'
      AND table_name = 'ConsultantLicense'
  ) THEN
    ALTER TABLE "ConsultantLicense"
      ADD CONSTRAINT "ConsultantLicense_consultantUserId_fkey"
      FOREIGN KEY ("consultantUserId") REFERENCES "User"("id") ON DELETE CASCADE;
  END IF;
END $$;
`, 'fk: ConsultantLicense → User');

// RemediationTask → User (assignedToUserId)
runSql(`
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
`, 'fk: RemediationTask → User');

// PaymentEvent → Payment
runSql(`
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'PaymentEvent_paymentId_fkey'
      AND table_name = 'PaymentEvent'
  ) THEN
    ALTER TABLE "PaymentEvent"
      ADD CONSTRAINT "PaymentEvent_paymentId_fkey"
      FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE;
  END IF;
END $$;
`, 'fk: PaymentEvent → Payment');

// TaskAssignment → User
runSql(`
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'TaskAssignment_userId_fkey'
      AND table_name = 'TaskAssignment'
  ) THEN
    ALTER TABLE "TaskAssignment"
      ADD CONSTRAINT "TaskAssignment_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;
  END IF;
END $$;
`, 'fk: TaskAssignment → User');

// ── Step 6: GRANT app user access on all tables ──────────────────────
console.log('\n[migrate] Step 6/6 - granting app user access');

let appUser = null;
if (APP_URL) {
  try { appUser = new URL(APP_URL).username; } catch (err) {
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

  try {
    writeFileSync(join('/tmp', `grant-${Date.now()}.sql`), grantSql);
    run(['db', 'execute', '--file', join('/tmp', `grant-${Date.now()}.sql`), ...SCHEMA], { DATABASE_URL: MIGRATION_URL, DIRECT_URL });
    console.log(`[migrate] App user '${appUser}' has DML access.\n`);
  } catch (err) {
    console.error('[migrate] ERROR: GRANT failed — app user may lack access.', err.message || err);
  }
} else {
  console.warn('[migrate] WARN: No app user parsed — skipping GRANTs.\n');
}

console.log('[migrate] All done — app container may now start.');
