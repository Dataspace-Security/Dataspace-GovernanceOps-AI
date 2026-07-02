import { describe, it, expect } from "vitest";
import {
  buildScopeOfAuditSheets,
  buildAuditorDeclarationSheets,
  buildExceptionFormatSheets,
  buildTorCyberAuditSheets,
  rollupBySubCode,
  SCOPE_OF_AUDIT_HEADER,
  AUDITOR_DECLARATION_HEADER,
  EXCEPTION_FORMAT_HEADER,
  AUDIT_AREAS,
  type AssessmentItemLite,
} from "./nse-bse-pack";
import {
  TOR_TYPE9_HEADER,
  TOR_TYPE9_ROWS,
  TOR_TYPE9_SHEET_NAME,
} from "./nse-bse-tor-scaffold";

describe("scope of audit", () => {
  it("emits header + 7 fixed category rows, blank when empty", () => {
    const [s] = buildScopeOfAuditSheets({ assets: [], vendors: [] });
    expect(s.name).toBe("Sheet1");
    expect(s.rows[0]).toEqual(SCOPE_OF_AUDIT_HEADER);
    expect(s.rows).toHaveLength(8); // header + 7 categories
    expect(s.rows[1]).toEqual([1, "PDC", ""]);
    expect(s.rows.map((r) => r[1])).toContain("Third-party service provider");
  });

  it("buckets assets by scopeLocationType and vendors under third-party; null -> others", () => {
    const [s] = buildScopeOfAuditSheets({
      assets: [
        { name: "Core DB", scopeLocationType: "pdc", criticality: "critical" },
        { name: "Mystery box", scopeLocationType: null },
      ],
      vendors: [{ name: "AWS", critical: true }],
    });
    const pdc = s.rows.find((r) => r[1] === "PDC")![2] as string;
    const others = s.rows.find((r) => r[1] === "Others")![2] as string;
    const tp = s.rows.find(
      (r) => r[1] === "Third-party service provider",
    )![2] as string;
    expect(pdc).toContain("Core DB");
    expect(others).toContain("Mystery box");
    expect(tp).toContain("AWS");
  });
});

describe("auditor declaration", () => {
  const items = (codes: [string, AssessmentItemLite["status"], boolean][]) =>
    codes.map(([code, status, applicable]) => ({ code, status, applicable }));

  it("all N/A with no assessment", () => {
    const [s] = buildAuditorDeclarationSheets({
      items: [],
      hasAssessment: false,
    });
    expect(s.rows[0]).toEqual(AUDITOR_DECLARATION_HEADER);
    expect(s.rows).toHaveLength(1 + AUDIT_AREAS.length);
    for (const r of s.rows.slice(1)) expect(r[3]).toBe("N/A");
    expect(s.rows[1][4]).toMatch(/No SEBI CSCRF self-assessment/);
  });

  it("fully implemented area -> Yes; an open one -> No; exempt-only -> N/A", () => {
    const [s] = buildAuditorDeclarationSheets({
      hasAssessment: true,
      items: items([
        ["SEBI-ID.AM.S1", "implemented", true], // Asset Inventory area -> Yes
        ["SEBI-ID.AM.S2", "implemented", true],
        ["SEBI-PR.AT.S1", "not_implemented", true], // Awareness -> No
        ["SEBI-GV.SC.S1", "na", true], // Supply chain -> all exempt/na -> N/A
      ]),
    });
    const cell = (label: string) => s.rows.find((r) => r[1] === label)!;
    expect(cell("Asset Inventory")[3]).toBe("Yes");
    expect(cell("Awareness and Training")[3]).toBe("No");
    expect(cell("Supply chain risk management")[3]).toBe("N/A");
  });

  it("rollupBySubCode prefix-matches and routes na correctly", () => {
    const r = rollupBySubCode(
      items([
        ["SEBI-GV.PO.S1", "implemented", true],
        ["SEBI-GV.PO.S2", "partial", true],
        ["SEBI-GV.OV.S1", "implemented", true], // different sub-code, excluded
      ]),
      ["GV.PO"],
    );
    expect(r.total).toBe(2);
    expect(r.implemented).toBe(1);
    expect(r.partial).toBe(1);
  });
});

describe("exception format", () => {
  it("preserves 13 headers, maps fields, blanks auditor/governance columns", () => {
    const [s] = buildExceptionFormatSheets({
      exceptions: [
        {
          standardCode: "GV.PO.S1",
          title: "Policy not reviewed",
          description: "Annual review overdue",
          source: "cyber_audit",
          category: "absence_of_control",
          riskRating: "high",
          boardApproved: true,
          approvedTimeline: new Date("2026-09-30T00:00:00Z"),
          closed: false,
          notes: "owner notified",
        },
      ],
    });
    expect(s.rows[0]).toEqual(EXCEPTION_FORMAT_HEADER);
    expect(s.rows[0]).toHaveLength(13);
    const row = s.rows[1];
    expect(row[0]).toBe(1);
    expect(row[1]).toBe("GV.PO.S1");
    expect(row[2]).toBe("Annual review overdue");
    expect(row[3]).toBe(""); // auditor observation blank
    expect(row[4]).toBe(""); // auditor recommendation blank
    expect(row[6]).toBe(""); // IT committee blank
    expect(row[7]).toMatch(/Board approved.*2026-09-30/); // board comment
    expect(row[9]).toBe("open");
    expect(row[11]).toBe("2026-09-30"); // deadline
    expect(row[12]).toBe("high");
  });
});

describe("tor cyber-audit (type 9)", () => {
  it("reproduces sheet name + header + scaffold rows", () => {
    const [s] = buildTorCyberAuditSheets({
      findings: {},
      hasAssessment: false,
    });
    expect(s.name).toBe(TOR_TYPE9_SHEET_NAME);
    // top row + header + meta row + every scaffold row
    expect(s.rows).toHaveLength(3 + TOR_TYPE9_ROWS.length);
    expect(s.rows[1]).toEqual(TOR_TYPE9_HEADER);
    expect(s.rows[1]).toHaveLength(18);
    // a data row carries clause + standard id + text in A..E
    const first = s.rows[3];
    expect(first[2]).toBe(TOR_TYPE9_ROWS[0].clause);
    expect(first[3]).toBe(TOR_TYPE9_ROWS[0].standardId);
  });

  it("overlays a gap pointer for not-implemented standards, blank for implemented", () => {
    const gapId = TOR_TYPE9_ROWS[0].standardId.split(/[,\s]+/)[0];
    const [s] = buildTorCyberAuditSheets({
      findings: { [gapId]: "not_implemented" },
      hasAssessment: true,
    });
    const row = s.rows[3];
    expect(String(row[5])).toMatch(/not yet implemented/);

    const okId = TOR_TYPE9_ROWS[0].standardId.split(/[,\s]+/)[0];
    const [s2] = buildTorCyberAuditSheets({
      findings: { [okId]: "implemented" },
      hasAssessment: true,
    });
    expect(s2.rows[3][5]).toBe(""); // implemented -> no finding
  });
});
