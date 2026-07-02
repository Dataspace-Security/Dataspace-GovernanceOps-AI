import { describe, it, expect } from "vitest";
import {
  cciParameterRows,
  CCI_PARAMETER_HEADER,
  CCI_REPORT_TOTAL_WEIGHTAGE,
  compliancePostureRows,
  COMPLIANCE_POSTURE_HEADER,
  boardHeadlineRows,
  boardAttentionRows,
  boardAttentionCount,
  BOARD_ATTENTION_HEADER,
  type CompliancePosture,
  type BoardReportInput,
  type BoardAttention,
} from "./report";

describe("SEBI report builders", () => {
  it("renders the official Annexure-K CCI parameter table (23 rows, weightage = 100)", () => {
    const rows = cciParameterRows();
    expect(rows.length).toBe(23);
    expect(CCI_PARAMETER_HEADER.length).toBe(rows[0].length);
    const weightCol = CCI_PARAMETER_HEADER.indexOf("Weightage");
    const sum = rows.reduce((acc, r) => acc + Number(r[weightCol]), 0);
    expect(sum).toBe(100);
    expect(CCI_REPORT_TOTAL_WEIGHTAGE).toBe(100);
  });

  it("builds compliance-status posture rows across all registers", () => {
    const posture: CompliancePosture = {
      vapt: { total: 2, open: 1, overdue: 1, openCritical: 1 },
      cyberAudit: { total: 1, open: 0, overdue: 0 },
      cci: { latestIndex: 82, band: "Optimal Cybersecurity Maturity" },
      submissions: { pending: 2, overdue: 1 },
      supplyChain: { sbomCoveragePct: 50, concentrationRisk: 1 },
    };
    const rows = compliancePostureRows(posture);
    expect(COMPLIANCE_POSTURE_HEADER).toEqual(["Area", "Metric", "Detail"]);
    expect(rows.length).toBe(5);
    expect(rows[0][0]).toBe("VAPT engagements");
    expect(rows[2][1]).toBe("82"); // CCI index
    // Each row matches the 3-column header.
    for (const r of rows) expect(r.length).toBe(3);
  });

  it("builds the board headline + attention-required rows (#291)", () => {
    const input: BoardReportInput = {
      entityName: "Acme Securities",
      categoryLabel: "Qualified RE",
      generatedAt: "2026-06-11T00:00:00.000Z",
      cciIndex: 82,
      cciBand: "Optimal Cybersecurity Maturity",
      readiness: 76,
    };
    const headline = boardHeadlineRows(input);
    expect(headline[0]).toEqual(["Regulated entity", "Acme Securities"]);
    expect(headline.find((r) => r[0] === "Cyber Capability Index")?.[1]).toBe(
      "82",
    );

    const attention: BoardAttention = {
      obligationsOverdue: 2,
      vaptOpenCritical: 1,
      cyberAuditsOpen: 0,
      submissionsOverdue: 0,
      concentrationRisk: 1,
      openIncidents: 0,
    };
    const rows = boardAttentionRows(attention);
    expect(BOARD_ATTENTION_HEADER).toEqual(["Item", "Count", "Status"]);
    expect(rows.length).toBe(6);
    // overdue obligations → Action required; cyber audits 0 → OK.
    expect(rows[0]).toEqual([
      "Statutory obligations overdue",
      "2",
      "Action required",
    ]);
    expect(rows[2]).toEqual(["Cyber audits not yet closed", "0", "OK"]);
    expect(boardAttentionCount(attention)).toBe(3); // obligations, vapt, concentration
  });

  it("board attention count is zero when everything is clear", () => {
    const clear: BoardAttention = {
      obligationsOverdue: 0,
      vaptOpenCritical: 0,
      cyberAuditsOpen: 0,
      submissionsOverdue: 0,
      concentrationRisk: 0,
      openIncidents: 0,
    };
    expect(boardAttentionCount(clear)).toBe(0);
    expect(boardAttentionRows(clear).every((r) => r[2] === "OK")).toBe(true);
  });

  it("shows placeholders when the CCI has not been filed", () => {
    const posture: CompliancePosture = {
      vapt: { total: 0, open: 0, overdue: 0, openCritical: 0 },
      cyberAudit: { total: 0, open: 0, overdue: 0 },
      cci: { latestIndex: null, band: null },
      submissions: { pending: 0, overdue: 0 },
      supplyChain: { sbomCoveragePct: 100, concentrationRisk: 0 },
    };
    const rows = compliancePostureRows(posture);
    expect(rows[2][1]).toBe("—");
    expect(rows[2][2]).toBe("Not filed");
  });
});
