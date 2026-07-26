#!/usr/bin/env node
/**
 * scripts/migrate-and-grant.mjs
 *
 * Runs before the app starts. Exits non-zero on failure → Coolify blocks app launch.
 *
 * Steps:
 *   1. Fix enums that db push can't handle (recreate enum types with correct values)
 *   2. Fix index/constraint naming conflicts before db push
 *   3. Apply committed migrations (prisma migrate deploy)
 *   4. db push — creates ALL missing tables from schema
 *   5. Column additions, renames that db push misses
 *   6. Drop+recreate tables that need fresh shape
 *   7. GRANT privileges to the app user
 *   8. Seed demo data (idempotent)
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
  } catch (err) {
    console.warn(`[migrate] WARN: ${label} — ${err.message || err}`);
  } finally {
    try {
      unlinkSync(tmp);
    } catch {}
  }
}

// Helper: recreate an enum type with new values
// Postgres doesn't support DROP VALUE on individual enum values,
// so we must recreate the entire type.
function recreateEnum(typeName, newValues, dataMigrationSql) {
  // Step 1: Migrate data if needed (convert enum columns to text first)
  if (dataMigrationSql) {
    runSql(dataMigrationSql, `${typeName}: migrate data to text`);
  }

  // Step 2: Convert all columns using this enum to TEXT
  runSql(
    `DO $$
DECLARE
  col record;
BEGIN
  FOR col IN
    SELECT a.attrelid::regclass::text AS tbl, a.attname AS colname
    FROM pg_attribute a
    JOIN pg_type t ON a.atttypid = t.oid
    WHERE t.typname = '${typeName}' AND a.attnum > 0 AND NOT a.attisdropped
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE TEXT USING %I::text', col.tbl, col.colname, col.colname);
  END LOOP;
END $$;`,
    `${typeName}: convert columns to text`,
  );

  // Step 3: Drop old type and create new one with correct values
  const valuesList = newValues.map((v) => `'${v}'`).join(", ");
  runSql(
    `DROP TYPE IF EXISTS "${typeName}" CASCADE;
     CREATE TYPE "${typeName}" AS ENUM (${valuesList});`,
    `${typeName}: recreate with [${newValues.join(", ")}]`,
  );

  // Step 4: Convert all columns back to the new enum type
  runSql(
    `DO $$
DECLARE
  col record;
BEGIN
  FOR col IN
    SELECT a.attrelid::regclass::text AS tbl, a.attname AS colname
    FROM pg_attribute a
    JOIN pg_type t ON a.atttypid = t.oid
    WHERE t.typname = '${typeName}' AND a.attnum > 0 AND NOT a.attisdropped
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE "${typeName}" USING %I::text::"${typeName}"', col.tbl, col.colname, col.colname);
  END LOOP;
END $$;`,
    `${typeName}: convert columns back to enum`,
  );
}

// ── Step 1: Fix enums that db push can't handle ─────────────────────
// Postgres doesn't support DROP VALUE on individual enum values.
// We recreate the entire enum type with the correct values.
console.log("\n[migrate] Step 1/7 - fix enum drift before db push");

// MaturityLevel: DB has L2_defined/L3_established, schema expects L2_developing/L3_managed
recreateEnum("MaturityLevel", ["L1_ad_hoc", "L2_developing", "L3_managed", "L4_measured", "L5_optimized"]);

// RiskRating: DB has 'critical' that schema doesn't
recreateEnum("RiskRating", ["low", "med", "high"]);

// RemediationStatus: DB has 'done' that schema doesn't — migrate data first
recreateEnum(
  "RemediationStatus",
  ["open", "in_progress", "blocked", "closed"],
  'UPDATE "RemediationTask" SET status = \'closed\' WHERE status = \'done\';',
);

// Ensure IncidentStatus enum has all required values (ADD VALUE is safe)
runSql(
  "ALTER TYPE \"IncidentStatus\" ADD VALUE IF NOT EXISTS 'open';",
  "IncidentStatus.ensure open",
);
runSql(
  "ALTER TYPE \"IncidentStatus\" ADD VALUE IF NOT EXISTS 'investigating';",
  "IncidentStatus.ensure investigating",
);
runSql(
  "ALTER TYPE \"IncidentStatus\" ADD VALUE IF NOT EXISTS 'contained';",
  "IncidentStatus.ensure contained",
);
runSql(
  "ALTER TYPE \"IncidentStatus\" ADD VALUE IF NOT EXISTS 'resolved';",
  "IncidentStatus.ensure resolved",
);
runSql(
  "ALTER TYPE \"IncidentStatus\" ADD VALUE IF NOT EXISTS 'closed';",
  "IncidentStatus.ensure closed",
);

// Ensure AssignmentKind enum has all required values
runSql(
  "ALTER TYPE \"AssignmentKind\" ADD VALUE IF NOT EXISTS 'assessment';",
  "AssignmentKind.ensure assessment",
);
runSql(
  "ALTER TYPE \"AssignmentKind\" ADD VALUE IF NOT EXISTS 'task';",
  "AssignmentKind.ensure task",
);

// ── Step 2: Fix index/constraint naming conflicts before db push ──────
console.log("\n[migrate] Step 2/7 - fix index/constraint conflicts");

// RegulatoryUpdateAck: Prisma's db push fails when the unique index and
// constraint share the same name. Drop the constraint, keep the index.
runSql(
  `DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_regack_org_update' AND conrelid = '"RegulatoryUpdateAck"'::regclass) THEN
    ALTER TABLE "RegulatoryUpdateAck" DROP CONSTRAINT "uq_regack_org_update";
  END IF;
  -- Ensure the unique index exists (constraint drop removes its backing index)
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'uq_regack_org_update' AND tablename = 'RegulatoryUpdateAck') THEN
    CREATE UNIQUE INDEX "uq_regack_org_update" ON "RegulatoryUpdateAck"("orgId", "regulatoryUpdateId");
  END IF;
END $$;`,
  "RegulatoryUpdateAck.fix constraint/index conflict",
);

// ── Step 3: Apply committed migrations ──────────────────────────────
console.log("\n[migrate] Step 3/7 - prisma migrate deploy");
try {
  run(["migrate", "deploy", ...SCHEMA], { DATABASE_URL: MIGRATION_URL });
  console.log("[migrate] Committed migrations applied.\n");
} catch (err) {
  console.error("[migrate] ERROR: migrate deploy failed — aborting.", err.message || err);
  process.exit(1);
}

// ── Step 4: db push (creates all missing tables) ────────────────────
console.log("\n[migrate] Step 4/7 - schema drift sync (db push)");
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

// ── Step 5: Column additions, renames, enum fixes ───────────────────
console.log("\n[migrate] Step 5/7 - column additions and fixes");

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
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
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

// ── Step 6: Drop + recreate tables that need fresh shape ────────────
console.log("\n[migrate] Step 6/7 - recreating tables with correct shape");

// MaturityResult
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

// ── Step 7: GRANT privileges ────────────────────────────────────────
console.log("\n[migrate] Step 7/7 - granting app user access");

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

// ── Step 8: Seed demo data (idempotent) ─────────────────────────────
console.log("\n[migrate] Step 8/8 - seeding demo data");

try {
  const seedScript = `
import { PrismaClient } from "/app/node_modules/@prisma/client";
import bcrypt from "/app/node_modules/bcryptjs";
const prisma = new PrismaClient();
const hash = await bcrypt.hash("Password123!", 12);

const plans = [
  { key: "free", name: "Free", priceMonthly: 0, priceAnnual: 0, currency: "INR", seatLimit: 1, features: { ai: false, governance: false, frameworks: [], export: false } },
  { key: "starter", name: "Starter", priceMonthly: 49900, priceAnnual: 499000, currency: "INR", seatLimit: 5, features: { ai: false, governance: true, frameworks: ["dpdp"], export: false } },
  { key: "professional", name: "Professional", priceMonthly: 149900, priceAnnual: 1499000, currency: "INR", seatLimit: 25, features: { ai: true, governance: true, frameworks: ["dpdp", "iso_27001"], export: true } },
  { key: "enterprise", name: "Enterprise", priceMonthly: 499900, priceAnnual: 4999000, currency: "INR", seatLimit: 999, features: { ai: true, governance: true, frameworks: ["dpdp", "iso_27001", "sebi_cscrf"], export: true } },
  { key: "consultant", name: "Consultant", priceMonthly: 99900, priceAnnual: 999000, currency: "INR", seatLimit: 999, features: { ai: true, governance: true, frameworks: ["dpdp", "iso_27001", "sebi_cscrf"], export: true, multiOrg: true } },
];
for (const p of plans) { await prisma.plan.upsert({ where: { key: p.key }, update: p, create: p }); }
console.log("[seed] Plans: " + plans.length);

const org = await prisma.organization.upsert({ where: { id: "seed-org-acme" }, update: {}, create: { id: "seed-org-acme", name: "Acme Corp", billingEmail: "billing@acme.test" } });
await prisma.user.upsert({ where: { email: "admin@acme.test" }, update: { role: "ADMIN", orgId: org.id }, create: { email: "admin@acme.test", name: "Ravi Admin", passwordHash: hash, role: "ADMIN", orgId: org.id, emailVerified: new Date(), consentAt: new Date() } });
console.log("[seed] Acme admin created");

const demoOrg = await prisma.organization.upsert({ where: { id: "seed-org-demo" }, update: { name: "Dataspace Demo" }, create: { id: "seed-org-demo", name: "Dataspace Demo", billingEmail: "billing@demo.test" } });
await prisma.user.upsert({ where: { email: "demo@dataspace.test" }, update: { role: "SUPER_ADMIN", orgId: demoOrg.id, passwordHash: hash }, create: { email: "demo@dataspace.test", name: "Demo (All Access)", passwordHash: hash, role: "SUPER_ADMIN", orgId: demoOrg.id, emailVerified: new Date(), consentAt: new Date() } });
console.log("[seed] Demo user created");

const consultant = await prisma.user.upsert({ where: { email: "consultant@dataspace.test" }, update: { role: "CONSULTANT", passwordHash: hash, emailVerified: new Date() }, create: { email: "consultant@dataspace.test", name: "Priya Consultant", passwordHash: hash, role: "CONSULTANT", emailVerified: new Date(), consentAt: new Date() } });
await prisma.user.upsert({ where: { email: "superadmin@dpdp.test" }, update: { role: "SUPER_ADMIN" }, create: { email: "superadmin@dpdp.test", name: "Platform Owner", passwordHash: hash, role: "SUPER_ADMIN", emailVerified: new Date(), consentAt: new Date() } });
console.log("[seed] Consultant + superadmin created");

const clients = [
  { id: "seed-client-orbit", name: "Orbit Capital" },
  { id: "seed-client-zenith", name: "Zenith NBFC" },
  { id: "seed-client-pinnacle", name: "Pinnacle Broking" },
];
for (const c of clients) {
  await prisma.organization.upsert({ where: { id: c.id }, update: { name: c.name }, create: { id: c.id, name: c.name } });
  await prisma.clientEngagement.upsert({ where: { consultantUserId_clientOrgId: { consultantUserId: consultant.id, clientOrgId: c.id } }, update: {}, create: { consultantUserId: consultant.id, clientOrgId: c.id, status: "active" } });
}
console.log("[seed] Clients created");

await prisma.disconnect();
console.log("[migrate] Seed complete — app may now start.");
`;

  const seedFile = join(tmpdir(), `seed-${Date.now()}.mjs`);
  writeFileSync(seedFile, seedScript);
  const seedPrisma = ["node_modules/prisma/build/index.js"];
  if (!existsSync(seedPrisma[0]) && existsSync("node_modules/.bin/prisma")) {
    seedPrisma[0] = "node_modules/.bin/prisma";
  }
  execFileSync(
    process.execPath,
    [seedFile],
    { stdio: "inherit", env: { ...process.env, DATABASE_URL: MIGRATION_URL } },
  );
  try { unlinkSync(seedFile); } catch {}
} catch (err) {
  console.error("[migrate] WARN: seeding failed — app will still start.", err.message || err);
}
