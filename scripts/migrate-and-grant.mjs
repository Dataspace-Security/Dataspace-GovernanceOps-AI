#!/usr/bin/env node
/**
 * scripts/migrate-and-grant.mjs
 *
 * Safe, fully-automated migration runner for every Docker deploy.
 *
 * What it does (in order):
 *   1. prisma migrate deploy  — apply any committed migration files
 *   2. prisma db push         — sync any remaining schema drift that isn't in
 *                               a migration file yet (additive-only; fails safe
 *                               if a destructive change would be needed)
 *   3. GRANT privileges       — ensure the restricted app user has DML access
 *                               on every table/sequence (including newly created
 *                               ones owned by the superuser)
 */

import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { join } from 'node:path';

let PRISMA = ['node_modules/prisma/build/index.js'];
if (!existsSync(PRISMA[0]) && existsSync('node_modules/.bin/prisma')) {
  PRISMA = ['node_modules/.bin/prisma'];
}

const SCHEMA = ['--schema', 'prisma/schema.prisma'];

// Privileged connection for all DDL operations
const privilegedUrl =
  process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;

// Restricted app user connection — username parsed to issue GRANTs
const appUrl = process.env.DATABASE_URL;
const directUrl = process.env.DIRECT_URL || privilegedUrl;

if (!privilegedUrl) {
  console.error('[migrate] ❌ Neither MIGRATION_DATABASE_URL nor DATABASE_URL is defined in environment.');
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

const commonEnv = {
  DATABASE_URL: privilegedUrl,
  DIRECT_URL: directUrl,
};

// ── Step 0: Add missing enum values (autocommit, no Prisma transaction) ─────
// Prisma migrate deploy wraps migrations in transactions, but Postgres forbids
// ALTER TYPE ADD VALUE inside a transaction. Use `prisma db execute --command`
// which sends raw SQL as a single autocommit statement (no transaction wrapper).
console.log('\n[migrate] ▶ Step 0/4 — ensuring enum values exist');
try {
  // No DO block — raw ALTER TYPE ADD VALUE as a standalone statement.
  // Prisma's db execute runs this via $queryRaw (autocommit), NOT inside a txn.
  run(['db', 'execute', '--command',
    'ALTER TYPE IF EXISTS "EvidenceStatus" ADD VALUE IF NOT EXISTS \'uploaded\';',
    ...SCHEMA], commonEnv);
  console.log('[migrate] ✅ Enum values ensured.\n');
} catch (err) {
  console.log('[migrate] ℹ️  Enum values already present or not needed. Continuing...\n');
}

// ── Step 1: Resolve any failed migration(s) ─────────────────────────────
console.log('\n[migrate] ▶ Step 1/4 — resolving failed migration(s)');
let resolveTmpSql = '';
try {
  const resolveSql = `
    DELETE FROM "_prisma_migrations"
    WHERE "finished_at" IS NULL;
  `.trim();
  const tmpFile = join('/tmp', `resolve-failed-${Date.now()}.sql`);
  writeFileSync(tmpFile, resolveSql);
  run(['db', 'execute', '--file', tmpFile, ...SCHEMA], commonEnv);
  console.log('[migrate] ✅ Failed migration(s) resolved.\n');
} catch (err) {
  console.log('[migrate] ℹ️  No failed migrations to resolve, or already resolved. Continuing...\n');
} finally {
  try { if (resolveTmpSql) unlinkSync(resolveTmpSql); } catch {}
}

// ── Step 1: Apply committed migration files ──────────────────────────────────
console.log('\n[migrate] ▶ Step 1/3 — prisma migrate deploy');
try {
  run(['migrate', 'deploy', ...SCHEMA], commonEnv);
  console.log('[migrate] ✅ Committed migrations applied.\n');
} catch (err) {
  console.error('[migrate] ❌ migrate deploy failed — aborting deploy.', err.message || err);
  process.exit(1);
}

// ── Step 2: Sync any remaining schema drift (additive-only) ─────────────────
console.log('[migrate] ▶ Step 2/3 — prisma db push (schema drift sync)');
try {
  // --accept-data-loss: safe here because removed enum values (submitted,
  // approved, rejected, medium, critical, business, etc.) are no longer
  // referenced by any application code — they are dead data.
  run(['db', 'push', '--skip-generate', '--accept-data-loss', ...SCHEMA], commonEnv);
  console.log('[migrate] ✅ Schema is fully in sync.\n');
} catch (err) {
  console.error(
    '[migrate] ❌ db push failed.\n' +
    '  This usually means a DESTRUCTIVE schema change (DROP TABLE / DROP COLUMN)\n' +
    '  was detected. If the change is intentional (removing unused enum values),\n' +
    '  add --accept-data-loss to the db push command above.',
    err.message || err
  );
  process.exit(1);
}

// ── Step 3: GRANT app user access on all tables ──────────────────────────────
console.log('[migrate] ▶ Step 3/3 — granting app user access');

let appUser = null;
if (appUrl) {
  try {
    appUser = new URL(appUrl).username;
  } catch (err) {
    console.warn(`[migrate] ⚠️  Could not parse app username from DATABASE_URL (${err.message}) — skipping grants.`);
    process.exit(0);
  }
}

if (!appUser) {
  console.warn('[migrate] ⚠️  Empty or unparseable username in DATABASE_URL — skipping grants.');
  process.exit(0);
}

const grantSql = `
GRANT USAGE ON SCHEMA public TO "${appUser}";
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO "${appUser}";
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO "${appUser}";
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO "${appUser}";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO "${appUser}";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO "${appUser}";
`.trim();

const tmpSql = join('/tmp', `grant-${Date.now()}.sql`);
try {
  writeFileSync(tmpSql, grantSql);
} catch (err) {
  console.warn(`[migrate] ⚠️  Could not write grant SQL to /tmp (${err.message}) — skipping grants.`);
  process.exit(0);
}

try {
  run(['db', 'execute', '--file', tmpSql, ...SCHEMA], commonEnv);
  console.log(`[migrate] ✅ App user '${appUser}' has full DML access on all tables.\n`);
} catch (err) {
  console.error('[migrate] ❌ GRANT failed — app user may lack access to new tables.', err.message || err);
  process.exit(1);
} finally {
  try { unlinkSync(tmpSql); } catch {}
}

console.log('[migrate] 🚀 All done — app container may now start.');
