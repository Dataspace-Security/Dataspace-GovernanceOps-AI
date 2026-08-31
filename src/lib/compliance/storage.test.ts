import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  putEvidenceFile,
  putPolicyDocument,
  putVaptReport,
  putAuditReport,
  putAssetFile,
  readEvidenceFile,
  deleteEvidenceFile,
  buildStorageKey,
  isAllowedType,
  contentTypeFor,
  extOf,
} from "./storage";
import { isS3Configured } from "./s3-contabo";

describe("Storage utility & S3 integration", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("identifies allowed file extensions and content types", () => {
    expect(isAllowedType("document.pdf")).toBe(true);
    expect(contentTypeFor("report.pdf")).toBe("application/pdf");
    expect(isAllowedType("image.png")).toBe(true);
    expect(contentTypeFor("photo.png")).toBe("image/png");
    expect(isAllowedType("script.exe")).toBe(false);
    expect(extOf("FILE.XLSX")).toBe("xlsx");
  });

  it("builds folder-structured storage keys correctly", () => {
    expect(buildStorageKey("item-123", "audit.pdf")).toMatch(
      /^evidence\/item-123\/[a-f0-9-]+-audit\.pdf$/,
    );
    expect(buildStorageKey("vapt/scan-456", "vapt.pdf")).toMatch(
      /^vapt\/scan-456\/[a-f0-9-]+-vapt\.pdf$/,
    );
    expect(buildStorageKey("policies/org-1/policy-sec", "sec.pdf")).toMatch(
      /^policies\/org-1\/policy-sec\/[a-f0-9-]+-sec\.pdf$/,
    );
    expect(buildStorageKey("policy-sec", "sec.pdf", "policies")).toMatch(
      /^policies\/policy-sec\/[a-f0-9-]+-sec\.pdf$/,
    );
  });

  it("correctly identifies when Contabo S3 is configured", () => {
    delete process.env.S3_BUCKET;
    expect(isS3Configured()).toBe(false);

    process.env.S3_BUCKET = "dataspacesecurity";
    process.env.S3_ENDPOINT = "https://eu2.contabostorage.com";
    process.env.S3_ACCESS_KEY_ID = "test_key";
    process.env.S3_SECRET_ACCESS_KEY = "test_secret";
    expect(isS3Configured()).toBe(true);
  });

  it("saves and reads folder-categorized files via local fallback when S3 unconfigured", async () => {
    delete process.env.S3_BUCKET;

    // Test policy document folder helper
    const polRes = await putPolicyDocument(
      "org-1",
      "cyber-security",
      "policy.pdf",
      Buffer.from("Policy Bytes"),
    );
    expect(polRes.key).toMatch(/^policies\/org-1\/cyber-security\//);

    // Test VAPT report folder helper
    const vaptRes = await putVaptReport(
      "vapt-99",
      "vapt-scan.pdf",
      Buffer.from("VAPT Bytes"),
    );
    expect(vaptRes.key).toMatch(/^vapt\/vapt-99\//);

    // Test Audit report folder helper
    const reportRes = await putAuditReport(
      "assess-101",
      "executive-report.pdf",
      Buffer.from("Report Bytes"),
    );
    expect(reportRes.key).toMatch(/^reports\/assess-101\//);

    // Test Asset folder helper
    const assetRes = await putAssetFile(
      "logos",
      "company-logo.png",
      Buffer.from("Asset Bytes"),
    );
    expect(assetRes.key).toMatch(/^assets\/logos\//);

    // Clean up
    await deleteEvidenceFile(polRes.key);
    await deleteEvidenceFile(vaptRes.key);
    await deleteEvidenceFile(reportRes.key);
    await deleteEvidenceFile(assetRes.key);
  });
});
