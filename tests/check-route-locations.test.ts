import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// The route-location guard is a plain CommonJS script; load it via createRequire
// so it runs under vitest's node environment without an ESM/CJS boundary issue.
const require = createRequire(import.meta.url);
const { checkRouteLocations } = require("../scripts/check-route-locations.js");

const ROOT = new URL("..", import.meta.url).pathname;

describe("check-route-locations", () => {
  it("flags route.ts files under a locale segment as violations", () => {
    // The exact shape of the AUTHZ-01 backdoor: a handler nested under
    // [locale] rather than inside one of the sanctioned API trees.
    const violations = checkRouteLocations(ROOT) as string[];
    const localeRoutes = violations.filter((rel: string) =>
      rel.startsWith("src/app/[locale]/"),
    );
    // The real tree must be clean of shadow locale routes.
    expect(localeRoutes).toEqual([]);
  });

  it("accepts routes inside the sanctioned API trees and rejects others", () => {
    const violations = checkRouteLocations(ROOT) as string[];
    const sanctioned = violations.filter(
      (rel: string) =>
        rel.startsWith("src/app/api/") || rel.startsWith("src/app/embed/api/"),
    );
    expect(sanctioned).toEqual([]);
  });

  describe("detector on a synthetic tree", () => {
    let tmp: string;

    function writeRoute(rel: string) {
      const abs = path.join(tmp, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, "export async function GET() {}\n");
    }

    beforeAll(() => {
      tmp = fs.mkdtempSync(path.join(os.tmpdir(), "route-check-"));
    });

    afterAll(() => {
      fs.rmSync(tmp, { recursive: true, force: true });
    });

    it("flags a shadow route under a locale segment", () => {
      writeRoute("src/app/[locale]/api/diag-login/route.ts");
      const violations = checkRouteLocations(tmp);
      expect(violations).toContain("src/app/[locale]/api/diag-login/route.ts");
    });

    it("accepts routes inside the sanctioned API trees", () => {
      fs.rmSync(tmp, { recursive: true, force: true });
      fs.mkdirSync(tmp, { recursive: true });
      writeRoute("src/app/api/users/route.ts");
      writeRoute("src/app/embed/api/consent/route.ts");
      expect(checkRouteLocations(tmp)).toEqual([]);
    });

    it("flags a top-level api route that is not under src/app/api", () => {
      fs.rmSync(tmp, { recursive: true, force: true });
      fs.mkdirSync(tmp, { recursive: true });
      writeRoute("src/app/apiary/x/route.ts"); // not src/app/api -> violation
      const violations = checkRouteLocations(tmp);
      expect(violations).toContain("src/app/apiary/x/route.ts");
    });
  });
});
