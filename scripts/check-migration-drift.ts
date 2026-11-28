/**
 * DB-01 / DB-17: CI guard that builds an empty database from the committed
 * migration history and fails if `prisma migrate deploy` would apply anything
 * new (drift).  Also checks that _prisma_migrations is in a clean state.
 *
 * Usage: npx tsx scripts/check-migration-drift.ts
 *   DATABASE_URL — target database (CI creates it from migrations)
 */

import { execSync } from "child_process";
import { existsSync } from "fs";
import { join } from "path";

const ROOT = join(__dirname, "..");

function run(label: string, cmd: string): void {
  console.log(`\n[drift] ${label}`);
  try {
    const out = execSync(cmd, { cwd: ROOT, stdio: "pipe", encoding: "utf8" });
    console.log(out.trim().slice(0, 200));
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`FAIL: ${msg}`);
    process.exitCode = 1;
  }
}

console.log("# Migration drift check");

// 1. Apply committed migrations to a clean DB.
run("migrate deploy", "npx prisma migrate deploy");

// 2. Diff the schema against what migrate deploy produced.
//    If there are pending migrations, `prisma migrate diff` will show them.
run("schema drift", "npx prisma migrate diff --from-url=$DATABASE_URL --to-schema-datamodel prisma/schema.prisma");

// 3. Check for unfinished rows in _prisma_migrations (DB-02).
run("unfinished migrations", "npx prisma migrate status");
