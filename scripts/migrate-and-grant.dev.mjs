#!/usr/bin/env node
/**
 * scripts/migrate-and-grant.dev.mjs
 *
 * Development database bootstrap & seeding script.
 * Runs Prisma schema sync (db push) and seeds initial reference data
 * for local development without affecting production settings.
 */

import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { config as loadDotenv } from "dotenv";

// Load .env
loadDotenv({ path: join(process.cwd(), ".env") });

const PRISMA = existsSync("node_modules/prisma/build/index.js")
  ? ["node_modules/prisma/build/index.js"]
  : ["node_modules/.bin/prisma"];

const TSX = existsSync("node_modules/tsx/dist/cli.mjs")
  ? ["node_modules/tsx/dist/cli.mjs"]
  : ["node_modules/.bin/tsx"];

const SCHEMA = ["--schema", "prisma/schema.prisma"];
const DEV_DB_URL =
  process.env.DATABASE_URL_DEV ||
  process.env.MIGRATION_DATABASE_URL ||
  process.env.DATABASE_URL;

if (!DEV_DB_URL) {
  console.error(
    "[migrate:dev] FATAL: No DATABASE_URL_DEV or DATABASE_URL set in environment.",
  );
  process.exit(1);
}

console.log("[migrate:dev] Starting development database bootstrap...");
console.log(
  `[migrate:dev] Target Database: ${DEV_DB_URL.replace(/:[^:@]+@/, ":***@")}`,
);

function runPrisma(args, env = {}, timeoutMs = 120000) {
  execFileSync(process.execPath, [...PRISMA, ...args], {
    stdio: "inherit",
    timeout: timeoutMs,
    env: {
      ...process.env,
      DATABASE_URL: DEV_DB_URL,
      DIRECT_URL: DEV_DB_URL,
      ...env,
    },
  });
}

// Step 1: Generate Prisma Client
console.log("\n[migrate:dev] Step 1/3 - Generating Prisma Client...");
try {
  runPrisma(["generate", ...SCHEMA]);
  console.log("[migrate:dev] OK: Prisma Client generated.");
} catch (err) {
  console.warn(
    `[migrate:dev] WARN: Prisma generate warning (file lock or existing client): ${err.message || err}`,
  );
}

// Step 2: Push Schema to Dev Database (db push)
console.log(
  "\n[migrate:dev] Step 2/3 - Pushing schema to development database...",
);
try {
  runPrisma(["db", "push", "--accept-data-loss", ...SCHEMA]);
  console.log("[migrate:dev] OK: Development schema updated.");
} catch (err) {
  console.error(
    `[migrate:dev] ERROR: Prisma db push failed -- ${err.message || err}`,
  );
  process.exit(1);
}

// Step 3: Seed Reference & Demo Data (manual by default)
if (process.env.AUTO_SEED === "true" || process.env.SEED_DATABASE === "true") {
  console.log(
    "\n[migrate:dev] Step 3/3 - Seeding reference data and demo accounts...",
  );
  try {
    const seedScript = join(process.cwd(), "prisma", "seed.ts");
    execFileSync(
      process.execPath,
      [...TSX, seedScript, "--database-url=" + DEV_DB_URL],
      {
        stdio: "inherit",
        timeout: 300000,
        env: {
          ...process.env,
          DATABASE_URL: DEV_DB_URL,
          NODE_ENV: "development",
          NODE_PATH: join(process.cwd(), "node_modules"),
        },
      },
    );
    console.log("[migrate:dev] OK: Seed completed.");
  } catch (err) {
    console.warn(`[migrate:dev] WARN: Seed failed -- ${err.message || err}`);
  }
} else {
  console.log(
    "\n[migrate:dev] Step 3/3 - Automatic seed disabled. Run 'npm run db:seed' manually when needed.",
  );
}

console.log("\n[migrate:dev] ===== Development DB Bootstrap Complete =====\n");
