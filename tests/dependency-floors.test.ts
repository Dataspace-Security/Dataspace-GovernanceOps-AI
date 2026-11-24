import { describe, it, expect } from "vitest";
import { execSync } from "node:child_process";

/**
 * DEP-01 (docs/review/2026-11-22): production dependencies carried 2 critical
 * (next) and high (better-auth, zod, sharp) advisories, frozen behind exact
 * pins. This test pins the patched versions so the tree cannot regress to a
 * vulnerable range. sharp is an optional dependency of next, so it is pinned
 * through next's range rather than a direct entry.
 *
 * A test that merely asserts versions are "at least the patched release"
 * would pass against the old tree — the point of the floor is that any
 * future bump below it (e.g. an accidental pin back to next@16.3.3) fails CI.
 */

/** Read the installed version of a package from node_modules. */
function installedVersion(pkg: string): string {
  return execSync(
    `node -p "require('./node_modules/${pkg}/package.json').version"`,
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  ).trim();
}

/** Parse "16.4.6" → [16, 4, 6]. */
function parseVersion(v: string): number[] {
  return v
    .split(".")
    .slice(0, 3)
    .map((n) => parseInt(n, 10));
}

/** True when `actual` is at least `min` (semver, numeric prefix). */
function atLeast(actual: string, min: string): boolean {
  const a = parseVersion(actual);
  const m = parseVersion(min);
  for (let i = 0; i < 3; i++) {
    const av = a[i] ?? 0;
    const mv = m[i] ?? 0;
    if (av > mv) return true;
    if (av < mv) return false;
  }
  return true;
}

/** The minimum patched versions this tree must keep (the DEP-01 fix). */
const FLOORS: Record<string, string> = {
  next: "16.4.6",
  "eslint-config-next": "16.4.6",
  "better-auth": "1.7.7",
  zod: "4.6.7",
  // sharp is an optionalDependency of next; pin it at the patched 0.35.5.
  sharp: "0.35.5",
};

describe("DEP-01: production dependency floors", () => {
  for (const [pkg, min] of Object.entries(FLOORS)) {
    it(`${pkg} is at least ${min}`, () => {
      const actual = installedVersion(pkg);
      expect(
        actual,
        `${pkg} resolved to ${actual}, below the ${min} floor`,
      ).toBeTruthy();
      expect(atLeast(actual, min)).toBe(true);
    });
  }

  it("package.json declares next and eslint-config-next at the patched 16.4.6", () => {
    const pkgJson = JSON.parse(
      execSync("cat package.json", {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }),
    );
    // The register's root cause was the exact pin that no patch ever lands in;
    // allow a caret so future patch releases are picked up, but never below 16.4.6.
    for (const dep of ["next", "eslint-config-next"] as const) {
      const declared = (pkgJson.dependencies?.[dep] ??
        pkgJson.devDependencies?.[dep]) as string;
      expect(declared, `${dep} not declared`).toBeTruthy();
      expect(atLeast(declared.replace(/^[\^~]/, ""), "16.4.6")).toBe(true);
    }
  });
});
