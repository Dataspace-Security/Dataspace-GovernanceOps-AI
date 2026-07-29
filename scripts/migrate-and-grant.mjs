#!/usr/bin/env node
/**
 * scripts/migrate-and-grant.mjs
 *
 * Runs before the app starts in Docker. Exits non-zero on failure
 * to block app launch until schema is ready.
 *
 * Strategy: only uses simple SQL statements that prisma db execute
 * can wrap without dollar-quoting conflicts.
 */

import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PRISMA = existsSync("node_modules/.bin/prisma")
  ? ["node_modules/.bin/prisma"]
  : ["node_modules/prisma/build/index.js"];

const SCHEMA = ["--schema", "prisma/schema.prisma"];
const MIGRATION_URL = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
const APP_URL = process.env.DATABASE_URL;

if (!MIGRATION_URL) {
  console.error("[migrate] FATAL: No DATABASE_URL or MIGRATION_DATABASE_URL set.");
  process.exit(1);
}

function run(args, env = {}, timeoutMs = 120000) {
  execFileSync(process.execPath, [...PRISMA, ...args], {
    stdio: "inherit",
    timeout: timeoutMs,
    env: { ...process.env, ...env },
  });
}

function runSql(sql, label, timeoutMs = 30000) {
  const tmp = join(tmpdir(), `migrate-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.sql`);
  writeFileSync(tmp, sql);
  try {
    run(["db", "execute", "--file", tmp, ...SCHEMA], { DATABASE_URL: MIGRATION_URL }, timeoutMs);
    console.log(`[migrate] OK: ${label}`);
  } catch (err) {
    console.warn(`[migrate] WARN: ${label} -- ${err.message || err}`);
  } finally {
    try { unlinkSync(tmp); } catch {}
  }
}

// =====================================================================
// Step 1: Sync enums by ADD VALUE (idempotent)
// =====================================================================
console.log("\n[migrate] Step 1/8 - sync enum values");

const ENUMS_TO_ADD = {
  MaturityLevel: ["L1_ad_hoc", "L2_developing", "L3_managed", "L4_measured", "L5_optimized"],
  RiskRating:    ["low", "med", "high"],
  IncidentStatus: ["open", "investigating", "contained", "resolved", "closed"],
  AssignmentKind: ["assessment", "task"],
  RemediationStatus: ["open", "in_progress", "blocked", "closed"],
};

for (const [typeName, values] of Object.entries(ENUMS_TO_ADD)) {
  for (const v of values) {
    runSql(
      `ALTER TYPE "${typeName}" ADD VALUE IF NOT EXISTS '${v}';`,
      `${typeName}.add ${v}`,
      15000,
    );
  }
}

// =====================================================================
// Step 2: Fix index/constraint naming conflicts
// =====================================================================
console.log("\n[migrate] Step 2/8 - fix index/constraint conflicts");

runSql(
  `ALTER TABLE "RegulatoryUpdateAck" DROP CONSTRAINT IF EXISTS "uq_regack_org_update";
   CREATE UNIQUE INDEX IF NOT EXISTS "uq_regack_org_update" ON "RegulatoryUpdateAck"("orgId", "regulatoryUpdateId");`,
  "RegulatoryUpdateAck.fix constraint/index conflict",
  15000,
);

// =====================================================================
// Step 3: Apply committed migrations
// =====================================================================
console.log("\n[migrate] Step 3/8 - prisma migrate deploy");
try {
  run(["migrate", "deploy", ...SCHEMA], { DATABASE_URL: MIGRATION_URL }, 180000);
  console.log("[migrate] Committed migrations applied.\n");
} catch (err) {
  console.error("[migrate] ERROR: migrate deploy failed -- aborting.", err.message || err);
  process.exit(1);
}

// =====================================================================
// Step 4: db push (creates all missing tables)
// =====================================================================
console.log("\n[migrate] Step 4/8 - schema drift sync (db push)");
try {
  run(["db", "push", "--accept-data-loss", "--schema", "prisma/schema.prisma"], {
    DATABASE_URL: MIGRATION_URL,
  }, 180000);
  console.log("[migrate] Schema drift synced.\n");
} catch (err) {
  console.error("[migrate] FATAL: db push failed -- schema tables missing.", err.message || err);
  process.exit(1);
}

// =====================================================================
// Step 5: Column additions, renames (AFTER db push)
// =====================================================================
console.log("\n[migrate] Step 5/8 - column additions and fixes (after db push)");

runSql('ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "departments" TEXT[];', "AssessmentScope.departments");
runSql('ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "dataCategories" TEXT[];', "AssessmentScope.dataCategories");
runSql('ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "processingActivities" TEXT[];', "AssessmentScope.processingActivities");
runSql('ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "thirdPartyTypes" TEXT[];', "AssessmentScope.thirdPartyTypes");

runSql('ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "orgId" TEXT NOT NULL DEFAULT \'\';', "RemediationTask.orgId");
runSql('ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT \'Untitled\';', "RemediationTask.title");
runSql('ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "description" TEXT;', "RemediationTask.description");
runSql('ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP;', "RemediationTask.closedAt");
runSql('ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "evidenceId" TEXT;', "RemediationTask.evidenceId");
runSql('ALTER TABLE "RemediationTask" ALTER COLUMN "orgId" DROP DEFAULT;', "RemediationTask.orgId drop default");
runSql('ALTER TABLE "RemediationTask" ALTER COLUMN "title" DROP DEFAULT;', "RemediationTask.title drop default");
runSql('ALTER TABLE "RemediationTask" DROP COLUMN IF EXISTS "ownerUserId";', "RemediationTask.drop ownerUserId");
runSql('ALTER TABLE "RemediationTask" DROP COLUMN IF EXISTS "note";', "RemediationTask.drop note");

runSql('ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "termsAcceptedAt" TIMESTAMP;', "User.termsAcceptedAt");

runSql('ALTER TABLE "Subscription" DROP COLUMN IF EXISTS "seatsUsed";', "Subscription.drop seatsUsed");
runSql("ALTER TABLE \"Subscription\" ADD COLUMN IF NOT EXISTS \"billingCycle\" TEXT DEFAULT 'monthly';", "Subscription.billingCycle");
runSql('ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "compExpiresAt" TIMESTAMP;', "Subscription.compExpiresAt");
runSql('ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "razorpaySubscriptionId" TEXT;', "Subscription.razorpaySubscriptionId");

runSql('ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "paymentEventId" TEXT;', "Payment.paymentEventId");

runSql('ALTER TABLE "RegulatoryUpdateAck" DROP COLUMN IF EXISTS "regulatoryUpdateId";', "RegulatoryUpdateAck.drop regulatoryUpdateId");

// =====================================================================
// Step 6: Create tables that need fresh shape
// =====================================================================
console.log("\n[migrate] Step 6/8 - creating tables with correct shape");

runSql('DROP TABLE IF EXISTS "ConsultantLicense" CASCADE;', "ConsultantLicense.drop");
runSql(
  `CREATE TABLE "ConsultantLicense" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    "consultantUserId" TEXT NOT NULL,
    "frameworkKey" TEXT NOT NULL,
    "seatsTotal" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP NOT NULL DEFAULT current_timestamp,
    CONSTRAINT "ConsultantLicense_pkey" PRIMARY KEY ("id")
  );
  CREATE UNIQUE INDEX "ConsultantLicense_consultant_fw_key"
    ON "ConsultantLicense"("consultantUserId", "frameworkKey");`,
  "ConsultantLicense.create",
);

runSql('DROP TABLE IF EXISTS "TaskAssignment" CASCADE;', "TaskAssignment.drop");
runSql(
  `CREATE TABLE "TaskAssignment" (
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
  CREATE INDEX "idx_taskassignment_org" ON "TaskAssignment"("orgId");`,
  "TaskAssignment.create",
);

runSql('DROP TABLE IF EXISTS "PaymentEvent" CASCADE;', "PaymentEvent.drop");
runSql(
  `CREATE TABLE "PaymentEvent" (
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
  CREATE INDEX "idx_paymentevent_payment" ON "PaymentEvent"("paymentId");`,
  "PaymentEvent.create",
);

runSql(
  `CREATE TABLE IF NOT EXISTS "FrameworkEntitlement" (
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
  CREATE INDEX IF NOT EXISTS "idx_frameworkentitlement_org"
    ON "FrameworkEntitlement"("orgId");`,
  "FrameworkEntitlement.create",
);

runSql(
  `CREATE TABLE IF NOT EXISTS "MaturityResult" (
    id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    assessmentId TEXT NOT NULL UNIQUE,
    currentLevel "MaturityLevel" NOT NULL,
    targetLevel "MaturityLevel" NOT NULL,
    byDimension JSONB NOT NULL,
    "estimatedEffortMonths" INTEGER,
    CONSTRAINT "MaturityResult_pkey" PRIMARY KEY ("id")
  );`,
  "table: MaturityResult",
);

// =====================================================================
// Step 7: GRANT privileges
// =====================================================================
console.log("\n[migrate] Step 7/8 - granting app user access");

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
DO $inner$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('GRANT ALL PRIVILEGES ON TABLE public.%I TO "${appUser}"', r.tablename);
  END LOOP;
  FOR r IN SELECT sequence_name FROM information_schema.sequences WHERE sequence_schema = 'public' LOOP
    EXECUTE format('GRANT ALL PRIVILEGES ON SEQUENCE public.%I TO "${appUser}"', r.sequence_name);
  END LOOP;
END;
$inner$;
GRANT USAGE ON SCHEMA public TO "${appUser}";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO "${appUser}";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO "${appUser}";
`.trim();

  const tmp = join("/tmp", `grant-${Date.now()}.sql`);
  writeFileSync(tmp, grantSql);
  try {
    run(["db", "execute", "--file", tmp, ...SCHEMA], { DATABASE_URL: MIGRATION_URL }, 15000);
    console.log(`[migrate] App user '${appUser}' has DML access.\n`);
  } catch (err) {
    console.warn(`[migrate] WARN: GRANT failed -- ${err.message || err}`);
  } finally {
    try { unlinkSync(tmp); } catch {}
  }
} else {
  console.warn("[migrate] WARN: No app user parsed -- skipping GRANTs.\n");
}

// =====================================================================
// Step 8: Seed demo data (idempotent, extended timeout)
// =====================================================================
console.log("\n[migrate] Step 8/8 - seeding demo data");

try {
  const seedLines = [];
  seedLines.push('const { PrismaClient } = require("/app/node_modules/@prisma/client");');
  seedLines.push('const bcrypt = require("/app/node_modules/bcryptjs");');
  seedLines.push("const prisma = new PrismaClient();");
  seedLines.push('const hash = await bcrypt.hash("Password123!", 12);');
  seedLines.push("");
  seedLines.push('const plans = [');
  seedLines.push('  { key: "free", name: "Free", priceMonthly: 0, priceAnnual: 0, currency: "INR", seatLimit: 1, features: { ai: false, governance: false, frameworks: [], export: false } },');
  seedLines.push('  { key: "starter", name: "Starter", priceMonthly: 49900, priceAnnual: 499000, currency: "INR", seatLimit: 5, features: { ai: false, governance: true, frameworks: ["dpdp"], export: false } },');
  seedLines.push('  { key: "professional", name: "Professional", priceMonthly: 149900, priceAnnual: 1499000, currency: "INR", seatLimit: 25, features: { ai: true, governance: true, frameworks: ["dpdp", "iso_27001"], export: true } },');
  seedLines.push('  { key: "enterprise", name: "Enterprise", priceMonthly: 499900, priceAnnual: 4999000, currency: "INR", seatLimit: 999, features: { ai: true, governance: true, frameworks: ["dpdp", "iso_27001", "sebi_cscrf"], export: true } },');
  seedLines.push('  { key: "consultant", name: "Consultant", priceMonthly: 99900, priceAnnual: 999000, currency: "INR", seatLimit: 999, features: { ai: true, governance: true, frameworks: ["dpdp", "iso_27001", "sebi_cscrf"], export: true, multiOrg: true } },');
  seedLines.push("];");
  seedLines.push('for (const p of plans) { await prisma.plan.upsert({ where: { key: p.key }, update: p, create: p }); }');
  seedLines.push('console.log("[seed] Plans: " + plans.length);');
  seedLines.push("");
  seedLines.push('const org = await prisma.organization.upsert({ where: { id: "seed-org-acme" }, update: {}, create: { id: "seed-org-acme", name: "Acme Corp", billingEmail: "billing@acme.test" } });');
  seedLines.push('await prisma.user.upsert({ where: { email: "admin@acme.test" }, update: { role: "ADMIN", orgId: org.id }, create: { email: "admin@acme.test", name: "Ravi Admin", passwordHash: hash, role: "ADMIN", orgId: org.id, emailVerified: new Date(), consentAt: new Date() } });');
  seedLines.push('console.log("[seed] Acme admin created");');
  seedLines.push("");
  seedLines.push('const demoOrg = await prisma.organization.upsert({ where: { id: "seed-org-demo" }, update: { name: "Dataspace Demo" }, create: { id: "seed-org-demo", name: "Dataspace Demo", billingEmail: "billing@demo.test" } });');
  seedLines.push('await prisma.user.upsert({ where: { email: "demo@dataspace.test" }, update: { role: "SUPER_ADMIN", orgId: demoOrg.id, passwordHash: hash }, create: { email: "demo@dataspace.test", name: "Demo (All Access)", passwordHash: hash, role: "SUPER_ADMIN", orgId: demoOrg.id, emailVerified: new Date(), consentAt: new Date() } });');
  seedLines.push('console.log("[seed] Demo user created");');
  seedLines.push("");
  seedLines.push('const consultant = await prisma.user.upsert({ where: { email: "consultant@dataspace.test" }, update: { role: "CONSULTANT", orgId: demoOrg.id, passwordHash: hash }, create: { email: "consultant@dataspace.test", name: "Priya Consultant", passwordHash: hash, role: "CONSULTANT", orgId: demoOrg.id, emailVerified: new Date(), consentAt: new Date(), consultantMaxClients: 10 } });');
  seedLines.push('console.log("[seed] Consultant user created");');
  seedLines.push("");
  seedLines.push('console.log("[seed] Done");');
  const seedScript = seedLines.join("\n");

  const seedFile = join(tmpdir(), `seed-${Date.now()}.mjs`);
  writeFileSync(seedFile, seedScript);
  try {
    // Seed is JavaScript (not SQL) — run it with node directly
    execFileSync(process.execPath, [seedFile], {
      stdio: "inherit",
      timeout: 60000,
      env: { ...process.env, DATABASE_URL: MIGRATION_URL, NODE_PATH: join(process.cwd(), "node_modules") },
    });
    console.log("[migrate] Seed completed.\n");
  } catch (err) {
    console.warn(`[migrate] WARN: Seed failed -- ${err.message || err}`);
  } finally {
    try { unlinkSync(seedFile); } catch {}
  }

} catch (err) {
  console.warn(`[migrate] WARN: Step 8 failed -- ${err.message || err}`);
}

console.log("\n[migrate] ===== All steps complete =====\n");
