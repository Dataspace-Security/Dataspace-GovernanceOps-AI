#!/usr/bin/env node

/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Fail the build when a Next.js route handler lives anywhere other than the
 * two sanctioned route trees:
 *
 *   src/app/api/**
 *   src/app/embed/api/**
 *
 * Anything else (e.g. a `route.ts` under a locale segment) is a shadow API
 * that bypasses the proxy, auth guards and rate limits applied to the public
 * API trees. Regression guard for AUTHZ-01 (docs/review/2026-11-22).
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const ALLOWED_PREFIXES = [
  path.join("src", "app", "api"),
  path.join("src", "app", "embed", "api"),
];

function isAllowed(relPath) {
  const normalized = relPath.split(path.sep).join("/");
  return ALLOWED_PREFIXES.some((prefix) => normalized.startsWith(prefix + "/"));
}

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(abs, out);
    } else if (entry.name === "route.ts") {
      out.push(abs);
    }
  }
}

/**
 * Return the repo-relative paths of every `route.ts` under `src` that is not
 * inside one of the sanctioned API trees.
 */
function checkRouteLocations(rootDir = ROOT) {
  const srcDir = path.join(rootDir, "src");
  const found = [];
  walk(srcDir, found);

  return found
    .filter((abs) => !isAllowed(path.relative(rootDir, abs)))
    .map((abs) => path.relative(rootDir, abs).split(path.sep).join("/"))
    .sort();
}

if (require.main === module) {
  const violations = checkRouteLocations();
  if (violations.length > 0) {
    console.error(
      "Route handlers found outside the sanctioned API trees " +
        "(src/app/api, src/app/embed/api):",
    );
    for (const rel of violations) {
      console.error(`  - ${rel}`);
    }
    console.error(
      "Move the route into src/app/api (or src/app/embed/api for embed) or delete it.",
    );
    process.exit(1);
  }

  console.log(
    "Route location check passed: all route.ts files are inside the sanctioned API trees.",
  );
}

module.exports = { checkRouteLocations };
