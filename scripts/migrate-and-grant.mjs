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
 *
 * Why step 2 is safe:
 *   `db push` without --accept-data-loss will EXIT NON-ZERO if any destructive
 *   change (DROP TABLE, DROP COLUMN, etc.) would be required. That aborts the
 *   deploy before the app container starts, which is exactly what we want.
 *   Only additive changes (ADD COLUMN IF NOT EXISTS, CREATE TABLE, CREATE INDEX)
 *   proceed silently.
 *
 * Required environment variables (set in docker-compose.production.yml):
 *   MIGRATION_DATABASE_URL  — postgres superuser (DDL + GRANT rights)
 *   DATABASE_URL            — restricted app user (used to parse the username)
 */

import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const PRISMA = ['node_modules/prisma/build/index.js'];
const SCHEMA = ['--schema', 'prisma/schema.prisma'];

// Privileged connection for all DDL operations
const privilegedUrl =
  process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;

// Restricted app user connection — username parsed to issue GRANTs
const appUrl = process.env.DATABASE_URL;

function run(args, env = {}) {
  execFileSync(process.execPath, [...PRISMA, ...args], {
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
}

// ── Step 1: Apply committed migration files ──────────────────────────────────
console.log('\n[migrate] ▶ Step 1/3 — prisma migrate deploy');
try {
  run(['migrate', 'deploy'], { DATABASE_URL: privilegedUrl });
  console.log('[migrate] ✅ Committed migrations applied.\n');
} catch (err) {
  console.error('[migrate] ❌ migrate deploy failed — aborting deploy.');
  process.exit(1);
}

// ── Step 2: Sync any remaining schema drift (additive-only) ─────────────────
// db push without --accept-data-loss fails if destructive changes are needed.
// That aborts the deploy safely before the app container ever starts.
console.log('[migrate] ▶ Step 2/3 — prisma db push (schema drift sync)');
try {
  run(
    ['db', 'push', '--skip-generate', ...SCHEMA],
    { DATABASE_URL: privilegedUrl, DIRECT_URL: privilegedUrl }
  );
  console.log('[migrate] ✅ Schema is fully in sync.\n');
} catch (err) {
  console.error(
    '[migrate] ❌ db push failed.\n' +
    '  This usually means a DESTRUCTIVE schema change (DROP TABLE / DROP COLUMN)\n' +
    '  was detected. Write an explicit migration in prisma/migrations/ to handle\n' +
    '  it safely, then redeploy.'
  );
  process.exit(1);
}

// ── Step 3: GRANT app user access on all tables ──────────────────────────────
console.log('[migrate] ▶ Step 3/3 — granting app user access');

let appUser;
try {
  appUser = new URL(appUrl).username;
} catch {
  console.warn('[migrate] ⚠️  Could not parse app username from DATABASE_URL — skipping grants.');
  process.exit(0);
}

if (!appUser) {
  console.warn('[migrate] ⚠️  Empty username in DATABASE_URL — skipping grants.');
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
writeFileSync(tmpSql, grantSql);

try {
  run(
    ['db', 'execute', '--file', tmpSql, ...SCHEMA],
    { DATABASE_URL: privilegedUrl, DIRECT_URL: privilegedUrl }
  );
  console.log(`[migrate] ✅ App user '${appUser}' has full DML access on all tables.\n`);
} catch (err) {
  console.error('[migrate] ❌ GRANT failed — app user may lack access to new tables.');
  process.exit(1);
} finally {
  try { unlinkSync(tmpSql); } catch {}
}

console.log('[migrate] 🚀 All done — app container may now start.');
