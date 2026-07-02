import { describe, it, expect } from "vitest";
import { isoTrustBadge } from "@/lib/iso/trust";

describe("isoTrustBadge", () => {
  it("reads Certified for certified-family stages regardless of readiness", () => {
    for (const stage of ["certified", "surveillance", "recertification"]) {
      const b = isoTrustBadge({ stage, overallPct: 10 });
      expect(b.key).toBe("certified");
      expect(b.label).toContain("Certified");
      expect(b.tone).toBe("ok");
    }
  });

  it("reads Audit in progress during stage 1 / stage 2", () => {
    expect(isoTrustBadge({ stage: "stage1", overallPct: 90 }).key).toBe(
      "in_audit",
    );
    expect(isoTrustBadge({ stage: "stage2", overallPct: 90 }).key).toBe(
      "in_audit",
    );
  });

  it("falls back to readiness bands in preparation", () => {
    expect(isoTrustBadge({ stage: "preparation", overallPct: 80 }).key).toBe(
      "ready",
    );
    expect(isoTrustBadge({ stage: "preparation", overallPct: 50 }).key).toBe(
      "developing",
    );
    expect(isoTrustBadge({ stage: "preparation", overallPct: 49 }).key).toBe(
      "early",
    );
  });

  it("treats a missing stage as preparation", () => {
    expect(isoTrustBadge({ stage: null, overallPct: 85 }).key).toBe("ready");
    expect(isoTrustBadge({ stage: undefined, overallPct: 20 }).key).toBe(
      "early",
    );
  });
});
