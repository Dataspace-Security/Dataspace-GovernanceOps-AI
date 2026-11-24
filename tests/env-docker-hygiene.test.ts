import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * SEC-03 (docs/review/2026-11-22): a real database credential and internal host
 * name were committed in .env.docker and pulled into the image build context via
 * .dockerignore's `!.env.docker` re-inclusion. This test pins the two fixes so
 * the credential / internal topology cannot be re-committed, and the file
 * cannot re-enter the build.
 */
const ROOT = path.resolve(__dirname, "..");

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

/** The value on a `KEY=value` line (first line only, no ${} refs). */
function envValue(text: string, key: string): string | null {
  for (const line of text.split("\n")) {
    const m = line.match(new RegExp(`^${key}=(.*)$`));
    if (m) return m[1].trim();
  }
  return null;
}

describe("SEC-03: .env.docker secret hygiene", () => {
  const ENV_DOCKER = ".env.docker";

  it("keeps the DB credential out of .env.docker (placeholders only)", () => {
    const text = read(ENV_DOCKER);
    // The password must be a placeholder, never a concrete value.
    const pw = envValue(text, "POSTGRES_PASSWORD");
    expect(pw).not.toBeNull();
    // Placeholder form: empty or wrapped in <...>; not a long real value.
    expect(pw === "" || /^<.*>$/u.test(pw ?? "")).toBe(true);
  });

  it("does not embed a concrete internal host / user / db name", () => {
    const text = read(ENV_DOCKER);
    for (const key of ["POSTGRES_HOST", "POSTGRES_USER", "POSTGRES_NAME"]) {
      const value = envValue(text, key);
      // Empty or a <...> placeholder; not a bare concrete identifier.
      expect(
        value === null || value === "" || /^<.*>$/u.test(value),
        `${key} must be a placeholder`,
      ).toBe(true);
    }
  });

  it("excludes .env.docker from the image build context (.dockerignore)", () => {
    const text = read(".dockerignore");
    const lines = text.split("\n").map((l) => l.trim());
    // The `!.env.docker` re-inclusion must be gone; the `.env.*` glob excludes it.
    expect(lines).not.toContain("!.env.docker");
    // And a generic `.env.*` (or `.env.docker`) exclusion must be present.
    const excludesEnvDocker =
      lines.includes(".env.*") ||
      lines.includes(".env.docker") ||
      lines.some((l) => /^\.\.env\./u.test(l) && !l.startsWith("!"));
    expect(excludesEnvDocker).toBe(true);
  });
});
