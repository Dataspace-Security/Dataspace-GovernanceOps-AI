#!/usr/bin/env node

/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Build gate for Dataspace GovernanceOps AI.
 * `prepush` runs format + lint + typecheck + tests + prisma + build (local).
 * `full` adds the network-backed security audit for CI.
 *
 * Usage:
 *   node scripts/build-check.js prepush   # full local gate matching CI quality+build
 *   node scripts/build-check.js full      # prepush + security audit
 *   node scripts/build-check.js deploy    # prisma + build only
 */

const { execSync } = require("child_process");

const colors = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  cyan: "\x1b[36m",
};

function log(message, color = "reset") {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logStep(step, message) {
  log(`\n${step} ${message}`, "cyan");
}

function logSuccess(message) {
  log(`[OK] ${message}`, "green");
}

function logWarning(message) {
  log(`[WARN] ${message}`, "yellow");
}

function logError(message) {
  log(`[ERROR] ${message}`, "red");
}

function runCommand(command, description, continueOnError = false) {
  const stepStartTime = Date.now();

  try {
    logStep("->", description);
    execSync(command, {
      stdio: "inherit",
      cwd: process.cwd(),
      shell: true,
    });

    const stepTime = ((Date.now() - stepStartTime) / 1000).toFixed(2);
    logSuccess(`${description} completed (${stepTime}s)`);
    return { success: true, time: parseFloat(stepTime) };
  } catch (error) {
    const stepTime = ((Date.now() - stepStartTime) / 1000).toFixed(2);

    if (continueOnError) {
      logWarning(`${description} failed but continuing... (${stepTime}s)`);
      return { success: false, time: parseFloat(stepTime) };
    }

    logError(`${description} failed (${stepTime}s)`);
    if (error instanceof Error && error.message) {
      logError(error.message);
    }
    throw error;
  }
}

function runQualityChecks(includeSecurityAudit) {
  const stepTimes = {};

  const fmtResult = runCommand("npm run format:check", "Prettier format check");
  stepTimes.Format = fmtResult.time;

  const lintResult = runCommand("npm run lint", "ESLint check");
  stepTimes.Lint = lintResult.time;

  const tcResult = runCommand("npm run typecheck", "TypeScript type check");
  stepTimes.TypeCheck = tcResult.time;

  // Fail fast if a route handler has leaked outside the sanctioned API trees
  // (src/app/api, src/app/embed/api). AUTHZ-01 regression guard.
  const routesResult = runCommand(
    "npm run check:routes",
    "Route location check",
  );
  stepTimes["RouteLocations"] = routesResult.time;

  const testResult = runCommand("npm run test", "Unit tests");
  stepTimes.Test = testResult.time;

  if (includeSecurityAudit) {
    const auditResult = runCommand(
      "npm run security:audit",
      "npm audit high-severity check",
    );
    stepTimes.Security = auditResult.time;
  }

  return stepTimes;
}

function main() {
  const startTime = Date.now();
  const args = process.argv.slice(2);
  const mode = args[0] || "full";
  const environment = args[1] || "production";

  log("\n" + "=".repeat(60), "bright");
  log("Dataspace GovernanceOps AI - Build Process", "bright");
  log("=".repeat(60) + "\n", "bright");

  let stepTimes = {};

  try {
    stepTimes = runQualityChecks(mode === "full");

    // CI build job also runs: prisma generate, db:push, db:migrate deploy, next build
    if (mode === "prepush" || mode === "deploy") {
      const prismaGen = runCommand("npx prisma generate", "Prisma generate");
      stepTimes["Prisma"] = prismaGen.time;

      // Use migrate deploy only — db push bypasses the migration ledger
      // and leaves the schema unmanaged, which then breaks migrate deploy
      // with P3005 on a populated DB.
      const migrateDeploy = runCommand(
        "npx prisma migrate deploy",
        "Prisma migrate deploy (apply pending migrations)",
      );
      stepTimes["Migrate Deploy"] = migrateDeploy.time;
    }

    if (mode === "prepush" || mode === "full" || mode === "deploy") {
      const buildResult = runCommand(
        "npm run build",
        `Next.js build (${environment})`,
      );
      stepTimes["Build"] = buildResult.time;
    }

    const totalTime = ((Date.now() - startTime) / 1000).toFixed(2);
    log("\n" + "=".repeat(60), "green");
    log(`BUILD COMPLETE! (${totalTime}s)`, "green");
    log("=".repeat(60) + "\n", "green");
  } catch {
    log("\n" + "=".repeat(60), "red");
    log("BUILD FAILED", "red");
    log("=".repeat(60) + "\n", "red");
    process.exit(1);
  }
}

main();
