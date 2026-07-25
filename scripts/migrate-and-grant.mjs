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
 *   4. GRANT privileges on new tables to the app user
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
console.log('\n[migrate] Step 0/4 - ensuring enum values exist');
runSql(
  "ALTER TYPE \"EvidenceStatus\" ADD VALUE IF NOT EXISTS 'uploaded';\n" +
  "ALTER TYPE \"AssignmentKind\" ADD VALUE IF NOT EXISTS 'assessment';\n" +
  "ALTER TYPE \"AssignmentKind\" ADD VALUE IF NOT EXISTS 'task';\n" +
  "ALTER TYPE \"PlanKey\" ADD VALUE IF NOT EXISTS 'professional';\n" +
  "ALTER TYPE \"PlanKey\" ADD VALUE IF NOT EXISTS 'enterprise';\n" +
  "ALTER TYPE \"PlanKey\" ADD VALUE IF NOT EXISTS 'consultant';\n" +
  "ALTER TYPE \"PlanKey\" ADD VALUE IF NOT EXISTS 'starter';\n" +
  "ALTER TYPE \"BillingCycle\" ADD VALUE IF NOT EXISTS 'monthly';\n" +
  "ALTER TYPE \"BillingCycle\" ADD VALUE IF NOT EXISTS 'annual';\n" +
  "ALTER TYPE \"SubscriptionStatus\" ADD VALUE IF NOT EXISTS 'trialing';\n",
  'enum values'
);

// ── Step 1: Apply committed migration files ─────────────────────────
console.log('\n[migrate] Step 1/4 - prisma migrate deploy');
try {
  run(['migrate', 'deploy', ...SCHEMA], { DATABASE_URL: MIGRATION_URL, DIRECT_URL });
  console.log('[migrate] Committed migrations applied.\n');
} catch (err) {
  console.error('[migrate] ERROR: migrate deploy failed — aborting.', err.message || err);
  process.exit(1);
}

// ── Step 2: Force-sync any remaining schema drift ───────────────────
// This catches tables/columns the migrations missed. Runs with the
// MIGRATION_URL so it has CREATE TABLE / ALTER TABLE permissions.
console.log('\n[migrate] Step 2/4 - schema drift sync (db push)');
try {
  run(['db', 'push', '--accept-data-loss', '--schema', 'prisma/schema.prisma'], { DATABASE_URL: MIGRATION_URL, DIRECT_URL });
  console.log('[migrate] Schema drift synced.\n');
} catch (err) {
  console.warn('[migrate] WARN: db push failed — continuing anyway.', err.message || err);
}

// ── Step 3: GRANT app user access on new tables ──────────────────────
console.log('\n[migrate] Step 3/4 - granting app user access');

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
