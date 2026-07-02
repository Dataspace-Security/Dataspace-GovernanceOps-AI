import { describe, it, expect } from "vitest";
import {
  CYBER_AUDIT_SCOPE_NOTE,
  auditCoverageVerdict,
  EVIDENCE_SECTIONS,
} from "./auditor-pack";

describe("SEBI auditor evidence pack", () => {
  it("states the official cyber-audit coverage scope", () => {
    expect(CYBER_AUDIT_SCOPE_NOTE).toMatch(/100% of critical/);
    expect(CYBER_AUDIT_SCOPE_NOTE).toMatch(/25% of non-critical/);
    expect(CYBER_AUDIT_SCOPE_NOTE).toMatch(/CERT-In/);
  });

  it("classifies per-function TOR coverage verdicts", () => {
    expect(auditCoverageVerdict(10, 0, 10)).toBe("Compliant");
    expect(auditCoverageVerdict(0, 0, 10)).toBe("Open");
    expect(auditCoverageVerdict(4, 3, 10)).toBe("Partially compliant");
    // Fully implemented after excluding N/A items → Compliant.
    expect(auditCoverageVerdict(8, 0, 10, 2)).toBe("Compliant");
    // No applicable standards → N/A.
    expect(auditCoverageVerdict(0, 0, 3, 3)).toBe("N/A");
    expect(auditCoverageVerdict(0, 0, 0)).toBe("N/A");
  });

  it("lists the evidence index sections in manifest order", () => {
    expect(EVIDENCE_SECTIONS[0]).toBe("Obligation evidence");
    expect(EVIDENCE_SECTIONS).toContain("VAPT engagements");
    expect(EVIDENCE_SECTIONS).toContain("Cyber audits");
    expect(EVIDENCE_SECTIONS.length).toBe(6);
  });
});
