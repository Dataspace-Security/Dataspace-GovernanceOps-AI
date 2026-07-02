import { describe, it, expect } from "vitest";
import { CREDENTIAL_FIELDS, effectiveCredsConfigured } from "./credentials";
import { PROVIDERS } from "./registry";

describe("effectiveCredsConfigured — non-credentialled providers", () => {
  it("never reports the manual/CSV provider as live-configured", async () => {
    // Regression: an empty field list must NOT be vacuously "configured",
    // or the UI routes manual import through the unsupported OAuth flow.
    expect(CREDENTIAL_FIELDS.manual).toBeUndefined();
    await expect(effectiveCredsConfigured("any-org", "manual")).resolves.toBe(
      false,
    );
  });
});

describe("CREDENTIAL_FIELDS", () => {
  it("defines fields for every credentialled provider", () => {
    // "manual" (CSV upload) carries no credentials; everything else does.
    for (const p of PROVIDERS.filter((p) => p.key !== "manual")) {
      expect(CREDENTIAL_FIELDS[p.key], `fields for ${p.key}`).toBeDefined();
      expect(CREDENTIAL_FIELDS[p.key].length).toBeGreaterThan(0);
    }
  });

  it("marks exactly the sensitive field as secret per provider", () => {
    // OAuth providers protect clientSecret; AWS protects secretAccessKey.
    expect(secretKeys("m365")).toEqual(["clientSecret"]);
    expect(secretKeys("google")).toEqual(["clientSecret"]);
    expect(secretKeys("servicenow")).toEqual(["clientSecret"]);
    expect(secretKeys("aws")).toEqual(["secretAccessKey"]);
  });

  it("uses canonical keys only", () => {
    const allowed = new Set([
      "clientId",
      "clientSecret",
      "tenant",
      "instance",
      "accessKeyId",
      "secretAccessKey",
      "region",
    ]);
    for (const fields of Object.values(CREDENTIAL_FIELDS)) {
      for (const f of fields) {
        expect(allowed.has(f.key), `unexpected key ${f.key}`).toBe(true);
        expect(f.label.length).toBeGreaterThan(0);
      }
    }
  });

  it("requires an instance for ServiceNow and a region for AWS", () => {
    expect(CREDENTIAL_FIELDS.servicenow.map((f) => f.key)).toContain(
      "instance",
    );
    expect(CREDENTIAL_FIELDS.aws.map((f) => f.key)).toContain("region");
  });
});

function secretKeys(provider: string): string[] {
  return CREDENTIAL_FIELDS[provider].filter((f) => f.secret).map((f) => f.key);
}
