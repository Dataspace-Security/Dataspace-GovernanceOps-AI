import fs from "node:fs";
import path from "node:path";

// The demo accounts' password is generated when the database is seeded:
// prisma/seed.ts writes it to the gitignored prisma/.secrets/demo-password.txt
// (or honours a DEMO_PASSWORD env var that both the seed and this helper read).
// No shared literal is committed to the repository (SEC-01,
// docs/review/2026-11-22).
//
// Path is resolved from __dirname (CJS) so the helper works under Playwright's
// transpiled spec loader — import.meta is not available there.
const DEMO_PASSWORD_FILE = path.resolve(
  __dirname,
  "..",
  "prisma",
  ".secrets",
  "demo-password.txt",
);

export function demoPassword(): string {
  const explicit = process.env.DEMO_PASSWORD?.trim();
  if (explicit) return explicit;
  if (fs.existsSync(DEMO_PASSWORD_FILE)) {
    return fs.readFileSync(DEMO_PASSWORD_FILE, "utf8").trim();
  }
  throw new Error(
    "[e2e] demo password not found. Seed the database with `npm run db:seed` " +
      "(it writes prisma/.secrets/demo-password.txt) or set DEMO_PASSWORD.",
  );
}
