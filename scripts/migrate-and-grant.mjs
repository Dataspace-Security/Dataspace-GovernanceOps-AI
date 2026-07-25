#!/usr/bin/env node
/**
 * scripts/migrate-and-grant.mjs
 *
 * Safe, fully-automated migration runner for every Docker deploy.
 *
 * What it does in order:
 *   1. ensure enum values exist
 *   2. prisma migrate deploy - apply committed migration files
 *   3. GRANT privileges - ensure the restricted app user has DML access
 *      on every table/sequence (including newly created ones owned by the
 *      superuser)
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

// Privileged connection for all DDL operations.
const privilegedUrl =
  process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;

// Restricted app user connection - username parsed to issue GRANTs.
const appUrl = process.env.DATABASE_URL;
const directUrl = process.env.DIRECT_URL || privilegedUrl;

if (!privilegedUrl) {
  console.error('[migrate] ERROR: Neither MIGRATION_DATABASE_URL nor DATABASE_URL is defined in environment.');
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

// Step 0: Add missing enum values.
// Prisma migrate deploy wraps migrations in transactions, but Postgres forbids
// ALTER TYPE ADD VALUE inside a transaction. Use db execute with a file so the
// SQL is sent directly.
console.log('\n[migrate] Step 0/3 - ensuring enum values exist');
const enumSql = join(tmpdir(), `enum-bootstrap-${Date.now()}.sql`);
try {
  writeFileSync(
    enumSql,
    'ALTER TYPE "EvidenceStatus" ADD VALUE IF NOT EXISTS \'uploaded\';\n'
  );
  run(['db', 'execute', '--file', enumSql, ...SCHEMA], commonEnv);
  console.log('[migrate] Enum values ensured.\n');
} catch {
  console.log('[migrate] Enum values already present or not needed. Continuing...\n');
} finally {
  try {
    unlinkSync(enumSql);
  } catch {}
}

// Step 1: Apply committed migration files.
console.log('\n[migrate] Step 1/3 - prisma migrate deploy');

// Resolve the known failed migration before deploy so Prisma can resume.
try {
  run(
    ['migrate', 'resolve', '--rolled-back', '20260724000000_add_evidence_status_uploaded', ...SCHEMA],
    commonEnv
  );
  console.log('[migrate] Existing failed migration marked rolled back.\n');
} catch {
  console.log('[migrate] No failed migration resolution needed. Continuing...\n');
}

try {
  run(['migrate', 'deploy', ...SCHEMA], commonEnv);
  console.log('[migrate] Committed migrations applied.\n');
} catch (err) {
  console.error('[migrate] ERROR: migrate deploy failed - aborting deploy.', err.message || err);
  process.exit(1);
}

// Step 2: GRANT app user access on all tables.
console.log('\n[migrate] Step 2/3 - granting app user access');

let appUser = null;
if (appUrl) {
  try {
    appUser = new URL(appUrl).username;
  } catch (err) {
    console.warn(`[migrate] WARN: Could not parse app username from DATABASE_URL (${err.message}) - skipping grants.`);
    process.exit(0);
  }
}

if (!appUser) {
  console.warn('[migrate] WARN: Empty or unparseable username in DATABASE_URL - skipping grants.');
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
  console.warn(`[migrate] WARN: Could not write grant SQL to /tmp (${err.message}) - skipping grants.`);
  process.exit(0);
}

try {
  run(['db', 'execute', '--file', tmpSql, ...SCHEMA], commonEnv);
  console.log(`[migrate] App user '${appUser}' has full DML access on all tables.\n`);
} catch (err) {
  console.error('[migrate] ERROR: GRANT failed - app user may lack access to new tables.', err.message || err);
  process.exit(1);
} finally {
  try { unlinkSync(tmpSql); } catch {}
}

console.log('[migrate] All done - app container may now start.');



