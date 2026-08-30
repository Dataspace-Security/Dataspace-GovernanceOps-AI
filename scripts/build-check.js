#!/usr/bin/env node

/**
 * Comprehensive Build Script — Dataspace GovernanceOps AI
 * Runs all validation checks before building for production.
 *
 * Usage:
 *   node scripts/build-check.js full        # lint + typecheck + tests + build
 *   node scripts/build-check.js deploy       # build only (for CI deploy step)
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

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
    logStep("→", description);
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
    } else {
      logError(`${description} failed (${stepTime}s)`);
      throw error;
    }
  }
}

function main() {
  const startTime = Date.now();
  const args = process.argv.slice(2);
  const mode = args[0] || "full";
  const environment = args[1] || "production";
  const stepTimes = {};

  log("\n" + "=".repeat(60), "bright");
  log("Dataspace GovernanceOps AI - Build Process", "bright");
  log("=".repeat(60) + "\n", "bright");

  try {
    if (mode === "full") {
      // 1. Format check
      const fmtResult = runCommand("npm run format:check", "Prettier format check");
      stepTimes["Format"] = fmtResult.time;

      // 2. Linting
      const lintResult = runCommand("npm run lint", "ESLint check");
      stepTimes["Lint"] = lintResult.time;

      // 3. TypeScript type check
      const tcResult = runCommand("npm run typecheck", "TypeScript type check");
      stepTimes["TypeCheck"] = tcResult.time;

      // 4. Tests
      const testResult = runCommand("npm test", "Vitest unit tests");
      stepTimes["Tests"] = testResult.time;
    } else if (mode !== "deploy") {
      logError(`Unknown build mode: ${mode}`);
      process.exit(1);
    }

    // 5. Next.js production build
    const envPrefix =
      environment === "production"
        ? "NODE_ENV=production"
        : "NODE_ENV=development";
    const buildResult = runCommand(
      `${envPrefix} npm run build`,
      `Next.js build (${environment})`
    );
    stepTimes["Next.js Build"] = buildResult.time;

    const totalTime = ((Date.now() - startTime) / 1000).toFixed(2);
    log("\n" + "=".repeat(60), "green");
    log(`BUILD COMPLETE! (${totalTime}s)`, "green");
    log("=".repeat(60) + "\n", "green");

    process.exit(0);
  } catch (error) {
    log("\n" + "=".repeat(60), "red");
    log("BUILD FAILED", "red");
    log("=".repeat(60) + "\n", "red");
    process.exit(1);
  }
}

main();
