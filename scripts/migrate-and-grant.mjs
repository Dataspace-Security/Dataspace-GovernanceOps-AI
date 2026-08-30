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
import {
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PRISMA = existsSync("node_modules/.bin/prisma")
  ? ["node_modules/.bin/prisma"]
  : ["node_modules/prisma/build/index.js"];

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

function run(args, env = {}, timeoutMs = 120000) {
  execFileSync(process.execPath, [...PRISMA, ...args], {
    stdio: "inherit",
    timeout: timeoutMs,
    env: { ...process.env, ...env },
  });
}

function runQuiet(args, env = {}, timeoutMs = 30000) {
  execFileSync(process.execPath, [...PRISMA, ...args], {
    stdio: "pipe",
    timeout: timeoutMs,
    env: { ...process.env, ...env },
  });
}

// Every caller is a fixup for a database built by the older migration history.
// Steps 5 and 6 hand-build tables whose shape predates the current
// schema.prisma -- the PaymentEvent they create has paymentId/razorpayEventId/
// type where the schema now has payment_id/order_id/event -- so running them
// against a database that already matches the schema corrupts it.
function repairSql(sql, label, timeoutMs = 30000) {
  if (SKIP_REPAIRS) return;
  const tmp = join(
    tmpdir(),
    `migrate-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.sql`,
  );
  writeFileSync(tmp, sql);
  try {
    run(
      ["db", "execute", "--file", tmp, ...SCHEMA],
      { DATABASE_URL: MIGRATION_URL },
      timeoutMs,
    );
    console.log(`[migrate] OK: ${label}`);
  } catch (err) {
    console.warn(`[migrate] WARN: ${label} -- ${err.message || err}`);
  } finally {
    try {
      unlinkSync(tmp);
    } catch {}
  }
}

// Absence of _prisma_migrations means the database has never been bootstrapped.
// The committed history cannot build the schema from zero -- migration
// 20260724000000 uses an enum value no earlier migration creates, and
// ALTER TYPE ADD VALUE cannot be used in the transaction that adds it -- so a
// fresh database is built from schema.prisma instead.
function isFreshDatabase() {
  const tmp = join(tmpdir(), `probe-${Date.now()}.sql`);
  writeFileSync(tmp, 'SELECT 1 FROM "_prisma_migrations" LIMIT 1;');
  try {
    runQuiet(
      ["db", "execute", "--file", tmp, ...SCHEMA],
      { DATABASE_URL: MIGRATION_URL },
      20000,
    );
    return false;
  } catch {
    return true;
  } finally {
    try {
      unlinkSync(tmp);
    } catch {}
  }
}

// Exit code 0 means the live database already has the shape schema.prisma
// describes. We compare the live DB (via DATABASE_URL) against the datamodel
// in schema.prisma — not schema.prisma against itself.
function matchesSchema() {
  try {
    runQuiet(
      [
        "migrate",
        "diff",
        "--from-schema-datasource",
        MIGRATION_URL,
        "--to-schema-datamodel",
        "prisma/schema.prisma",
        "--exit-code",
      ],
      { DATABASE_URL: MIGRATION_URL },
      60000,
    );
    return true;
  } catch {
    return false;
  }
}

function migrationNames() {
  if (!existsSync("prisma/migrations")) return [];
  return readdirSync("prisma/migrations", { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

// Read straight from schema.prisma so this can never drift out of sync with it.
function enumsFromSchema() {
  const src = readFileSync("prisma/schema.prisma", "utf8");
  const out = {};
  for (const [, name, body] of src.matchAll(/enum\s+(\w+)\s*\{([^}]*)\}/g)) {
    out[name] = body
      .split("\n")
      .map((line) => line.replace(/\/\/.*$/, "").trim())
      .filter(Boolean);
  }
  return out;
}

// =====================================================================
// Step 0: Bootstrap an empty database straight from schema.prisma
// =====================================================================
const FRESH = isFreshDatabase();

if (FRESH) {
  console.log(
    "\n[migrate] Step 0 - empty database, building schema from schema.prisma",
  );
  try {
    run(
      ["db", "push", "--accept-data-loss", "--skip-generate", ...SCHEMA],
      { DATABASE_URL: MIGRATION_URL },
      180000,
    );
  } catch (err) {
    console.error(
      "[migrate] FATAL: initial db push failed.",
      err.message || err,
    );
    process.exit(1);
  }
  for (const name of migrationNames()) {
    try {
      runQuiet(["migrate", "resolve", "--applied", name, ...SCHEMA], {
        DATABASE_URL: MIGRATION_URL,
      });
      console.log(`[migrate] recorded as applied: ${name}`);
    } catch (err) {
      console.warn(
        `[migrate] WARN: could not record ${name} -- ${err.message || err}`,
      );
    }
  }
}

const SKIP_REPAIRS = matchesSchema();
console.log(
  SKIP_REPAIRS
    ? "[migrate] Database matches schema.prisma - skipping legacy repair steps"
    : "[migrate] Database predates current schema.prisma - repair steps enabled",
);

// =====================================================================
// Step 1: Sync enums by ADD VALUE (idempotent)
// =====================================================================
console.log("\n[migrate] Step 1/8 - sync enum values");

// Enum types whose values have drifted across releases. Only the names are
// listed here -- the values are read from schema.prisma, because adding a value
// the schema does not declare makes the db push in Step 4 fail trying to drop it.
const ENUMS_TO_SYNC = [
  "EvidenceStatus",
  "MaturityLevel",
  "RiskRating",
  "IncidentStatus",
  "AssignmentKind",
  "RemediationStatus",
];

const schemaEnums = enumsFromSchema();

for (const typeName of ENUMS_TO_SYNC) {
  const values = schemaEnums[typeName];
  if (!values || values.length === 0) {
    console.warn(
      `[migrate] WARN: ${typeName} not found in schema.prisma -- skipping`,
    );
    continue;
  }
  repairSql(
    values
      .map((v) => `ALTER TYPE "${typeName}" ADD VALUE IF NOT EXISTS '${v}';`)
      .join("\n"),
    `${typeName}.sync [${values.join(", ")}]`,
    15000,
  );
}

// =====================================================================
// Step 2: Fix index/constraint naming conflicts + orphaned enum types
// =====================================================================
console.log("\n[migrate] Step 2/8 - fix index/constraint conflicts");

repairSql(
  `ALTER TABLE "RegulatoryUpdateAck" DROP CONSTRAINT IF EXISTS "uq_regack_org_update";
   CREATE UNIQUE INDEX IF NOT EXISTS "uq_regack_org_update" ON "RegulatoryUpdateAck"("orgId", "regulatoryUpdateId");`,
  "RegulatoryUpdateAck.fix constraint/index conflict",
  15000,
);

// PlanKey enum recreation: DB has 'consultant' but schema doesn't
// (free, starter, professional, enterprise). Postgres cannot DROP VALUE
// from an enum, so we must recreate the type. We do this with simple
// ALTER TABLE statements (no dollar-quoting, no DO blocks) because
// prisma db execute cannot handle dollar-quoted PL/pgSQL.
//
// Step 2a: Remove the Plan row using 'consultant' (Plan.key is UNIQUE,
// so remapping to 'professional' would collide). Cast to text to bypass
// the orphaned enum value that Prisma's comparison cannot match.
repairSql(
  `DELETE FROM "Plan" WHERE key::text='consultant';`,
  "PlanKey.delete consultant plan row",
  15000,
);

// Step 2b: Add planKey to Subscription as TEXT with a default (db push
// in Step 4 cannot add a required column to a table with existing rows).
repairSql(
  `ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "planKey" TEXT DEFAULT 'free';`,
  "Subscription.add planKey column",
  15000,
);

// Step 2c: Convert PlanKey columns from enum to TEXT
repairSql(
  `ALTER TABLE "Plan" ALTER COLUMN "key" TYPE TEXT USING "key"::text;`,
  "PlanKey.Plan.key -> TEXT",
  15000,
);
repairSql(
  `ALTER TABLE "Subscription" ALTER COLUMN "planKey" TYPE TEXT USING "planKey"::text;`,
  "PlanKey.Subscription.planKey -> TEXT",
  15000,
);

// Step 2d: Drop old type (no CASCADE — columns were already converted to TEXT
// in Step 2c), create new one matching schema.prisma
repairSql(
  `DROP TYPE IF EXISTS "PlanKey";
   CREATE TYPE "PlanKey" AS ENUM ('free', 'starter', 'professional', 'enterprise');`,
  "PlanKey.recreate enum",
  15000,
);

// Step 2e: Drop the TEXT default on planKey — Postgres cannot auto-cast
// a text default ('free'::text) to the new PlanKey enum.
repairSql(
  `ALTER TABLE "Subscription" ALTER COLUMN "planKey" DROP DEFAULT;`,
  "Subscription.planKey drop default",
  15000,
);

// Step 2f: Convert columns back to new PlanKey type
repairSql(
  `ALTER TABLE "Plan" ALTER COLUMN "key" TYPE "PlanKey" USING "key"::"PlanKey";`,
  "PlanKey.Plan.key -> PlanKey",
  15000,
);
repairSql(
  `ALTER TABLE "Subscription" ALTER COLUMN "planKey" TYPE "PlanKey" USING "planKey"::"PlanKey";`,
  "PlanKey.Subscription.planKey -> PlanKey",
  15000,
);

// Step 2g: Re-add the enum default now that the column is the right type
repairSql(
  `ALTER TABLE "Subscription" ALTER COLUMN "planKey" SET DEFAULT 'free'::"PlanKey";`,
  "Subscription.planKey set PlanKey default",
  15000,
);

// =====================================================================
// Step 3: Resolve failed migrations, then apply committed migrations
// =====================================================================
console.log("\n[migrate] Step 3/8 - resolve failed migrations");
const migrationDirs = migrationNames();
for (const name of migrationDirs) {
  try {
    runQuiet(["migrate", "resolve", "--applied", name, ...SCHEMA], {}, 15000);
    console.log(`[migrate] resolved as applied: ${name}`);
  } catch (err) {
    // Already resolved or other benign error — continue
    console.debug(`[migrate] resolve ${name}: ${err.message || err}`);
  }
}

console.log("\n[migrate] Step 4/8 - prisma migrate deploy");
try {
  run(
    ["migrate", "deploy", ...SCHEMA],
    { DATABASE_URL: MIGRATION_URL },
    180000,
  );
  console.log("[migrate] Committed migrations applied.\n");
} catch (err) {
  console.error(
    "[migrate] ERROR: migrate deploy failed -- aborting.",
    err.message || err,
  );
  process.exit(1);
}

// =====================================================================
// Step 5: schema drift sync (db push) — only if schema differs
// =====================================================================
console.log("\n[migrate] Step 5/8 - schema drift sync (db push)");
const NEEDS_PUSH = !matchesSchema();
if (!NEEDS_PUSH) {
  console.log("[migrate] Schema already matches - skipping db push.\n");
} else {
  try {
    run(
      ["db", "push", "--accept-data-loss", "--schema", "prisma/schema.prisma"],
      {
        DATABASE_URL: MIGRATION_URL,
      },
      180000,
    );
    console.log("[migrate] Schema drift synced.\n");
  } catch (err) {
    console.warn(
      "[migrate] WARN: db push could not auto-sync (schema may already match after repairs).",
      err.message || err,
    );
    console.warn(
      "[migrate] If the app starts correctly, this is safe to ignore.\n",
    );
  }
}

// =====================================================================
// Step 6: Column additions, renames (AFTER db push)
// =====================================================================
console.log(
  "\n[migrate] Step 6/8 - column additions and fixes (after db push)",
);

repairSql(
  'ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "departments" TEXT[];',
  "AssessmentScope.departments",
);
repairSql(
  'ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "dataCategories" TEXT[];',
  "AssessmentScope.dataCategories",
);
repairSql(
  'ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "processingActivities" TEXT[];',
  "AssessmentScope.processingActivities",
);
repairSql(
  'ALTER TABLE "AssessmentScope" ADD COLUMN IF NOT EXISTS "thirdPartyTypes" TEXT[];',
  "AssessmentScope.thirdPartyTypes",
);

repairSql(
  'ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "orgId" TEXT NOT NULL DEFAULT \'\';',
  "RemediationTask.orgId",
);
repairSql(
  'ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT \'Untitled\';',
  "RemediationTask.title",
);
repairSql(
  'ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "description" TEXT;',
  "RemediationTask.description",
);
repairSql(
  'ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP;',
  "RemediationTask.closedAt",
);
repairSql(
  'ALTER TABLE "RemediationTask" ADD COLUMN IF NOT EXISTS "evidenceId" TEXT;',
  "RemediationTask.evidenceId",
);
repairSql(
  'ALTER TABLE "RemediationTask" ALTER COLUMN "orgId" DROP DEFAULT;',
  "RemediationTask.orgId drop default",
);
repairSql(
  'ALTER TABLE "RemediationTask" ALTER COLUMN "title" DROP DEFAULT;',
  "RemediationTask.title drop default",
);
repairSql(
  'ALTER TABLE "RemediationTask" DROP COLUMN IF EXISTS "ownerUserId";',
  "RemediationTask.drop ownerUserId",
);
repairSql(
  'ALTER TABLE "RemediationTask" DROP COLUMN IF EXISTS "note";',
  "RemediationTask.drop note",
);

repairSql(
  'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "termsAcceptedAt" TIMESTAMP;',
  "User.termsAcceptedAt",
);

repairSql(
  'ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "seatsUsed" INTEGER NOT NULL DEFAULT 1;',
  "Subscription.seatsUsed",
);
repairSql(
  'ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "billingCycle" TEXT DEFAULT \'monthly\';',
  "Subscription.billingCycle",
);
repairSql(
  'ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "compExpiresAt" TIMESTAMP;',
  "Subscription.compExpiresAt",
);
repairSql(
  'ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "razorpaySubscriptionId" TEXT;',
  "Subscription.razorpaySubscriptionId",
);
repairSql(
  'ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "provider" TEXT DEFAULT \'cashfree\';',
  "Subscription.provider",
);

repairSql(
  'ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "paymentEventId" TEXT;',
  "Payment.paymentEventId",
);

repairSql(
  'ALTER TABLE "RegulatoryUpdateAck" DROP COLUMN IF EXISTS "regulatoryUpdateId";',
  "RegulatoryUpdateAck.drop regulatoryUpdateId",
);

// =====================================================================
// Step 6: Create tables that need fresh shape
// =====================================================================
console.log("\n[migrate] Step 7/8 - creating tables with correct shape");

repairSql(
  'DROP TABLE IF EXISTS "ConsultantLicense" CASCADE;',
  "ConsultantLicense.drop",
);
repairSql(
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

repairSql(
  'DROP TABLE IF EXISTS "TaskAssignment" CASCADE;',
  "TaskAssignment.drop",
);
repairSql(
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

repairSql('DROP TABLE IF EXISTS "PaymentEvent" CASCADE;', "PaymentEvent.drop");
repairSql(
  `CREATE TABLE "PaymentEvent" (
    id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    "order_id" TEXT,
    "payment_id" TEXT UNIQUE,
    event TEXT NOT NULL,
    amount INTEGER,
    notes JSONB,
    "createdAt" TIMESTAMP NOT NULL DEFAULT current_timestamp,
    CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
  );
  CREATE INDEX "idx_paymentevent_payment" ON "PaymentEvent"("payment_id");
  CREATE INDEX "idx_paymentevent_created" ON "PaymentEvent"("createdAt");`,
  "PaymentEvent.create",
);

repairSql(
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

repairSql(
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
console.log("\n[migrate] Step 8/8 - granting app user access");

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
DO \$inner\$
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
\$inner\$;
GRANT USAGE ON SCHEMA public TO "${appUser}";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO "${appUser}";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO "${appUser}";
`.trim();

  const tmp = join("/tmp", `grant-${Date.now()}.sql`);
  writeFileSync(tmp, grantSql);
  try {
    run(
      ["db", "execute", "--file", tmp, ...SCHEMA],
      { DATABASE_URL: MIGRATION_URL },
      15000,
    );
    console.log(`[migrate] App user '${appUser}' has DML access.\n`);
  } catch (err) {
    console.warn(`[migrate] WARN: GRANT failed -- ${err.message || err}`);
  } finally {
    try {
      unlinkSync(tmp);
    } catch {}
  }
} else {
  console.warn("[migrate] WARN: No app user parsed -- skipping GRANTs.\n");
}

// =====================================================================
// Step 8: Seed demo data (idempotent, extended timeout)
// =====================================================================
console.log("\n[migrate] Step 9/8 - seeding demo data (non-fatal)");

// The full seed (prisma/seed.ts) creates frameworks, controls, questions,
// mappings, consent purposes, plans, users, and all reference data.
// NOTE: prisma.config.ts causes Prisma to skip env var loading, so we
// invoke tsx directly (from /app) and pass --database-url as a CLI arg.
try {
  const seedScript = join(process.cwd(), "prisma", "seed.ts");
  execFileSync(
    join(process.cwd(), "node_modules/.bin/tsx"),
    [seedScript, "--database-url=" + MIGRATION_URL],
    {
      stdio: "inherit",
      timeout: 300000,
      env: {
        ...process.env,
        NODE_ENV: "production",
        NODE_PATH: join(process.cwd(), "node_modules"),
      },
    },
  );
  console.log("[migrate] Seed completed.\n");
} catch (err) {
  console.warn("[migrate] WARN: Seed failed -- " + (err.message || err));
  console.warn(
    "[migrate] If the seed already ran on a previous deploy, this is safe to ignore.\n",
  );
}

console.log("\n[migrate] ===== All steps complete =====\n");
