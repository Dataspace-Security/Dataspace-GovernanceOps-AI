import { prisma } from "@/lib/prisma";
import { buildXlsx, type Sheet, type Cell } from "@/lib/xlsx";
import { allRegisterCsvs } from "@/lib/compliance/registers";
import { getIsoWorkspace } from "@/lib/iso/queries";
import { getIsoPackSummary } from "@/lib/iso/pack";
import { BAND_LABEL } from "@/lib/iso/readiness";

/**
 * Multi-sheet ISMS workbook (.xlsx): a Summary sheet plus one sheet per ISO
 * register. Rather than re-deriving every register's columns, this reuses the
 * existing CSV builders (allRegisterCsvs) and parses each ISO CSV back into
 * rows — so the workbook stays in lock-step with the audit-pack ZIP/CSVs.
 */

// RFC-4180 parse matching csvCell's quoting (toCsv joins rows with "\n",
// quotes a field when it contains " , or newline, and doubles inner quotes).
export function parseCsv(text: string): Cell[][] {
  const rows: Cell[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  row.push(field);
  rows.push(row);
  return rows;
}

// Friendly, ≤31-char sheet names (buildXlsx also sanitises/truncates).
const NAME_OVERRIDE: Record<string, string> = {
  "iso-27001-soa.csv": "Statement of Applicability",
  "iso-27001-control-risk-coverage.csv": "Risk-control traceability",
  "iso-27001-soa-snapshots.csv": "SoA snapshots",
};

function sheetName(filename: string): string {
  if (NAME_OVERRIDE[filename]) return NAME_OVERRIDE[filename];
  const base = filename
    .replace(/^iso-27001-/, "")
    .replace(/\.csv$/, "")
    .replace(/-/g, " ");
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export async function buildIsoWorkbook(orgId: string): Promise<Buffer> {
  const [org, ws, pack, csvs] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
    getIsoWorkspace(orgId),
    getIsoPackSummary(orgId),
    allRegisterCsvs(orgId),
  ]);

  const isoCsvs = csvs.filter((c) => c.filename.startsWith("iso-27001-"));

  const registerSheets: Sheet[] = isoCsvs.map((c) => ({
    name: sheetName(c.filename),
    rows: parseCsv(c.csv),
  }));

  const summary: Sheet = {
    name: "Summary",
    rows: [
      ["Dataspace GovernanceOps — ISO/IEC 27001:2022 ISMS Workbook"],
      [],
      ["Organisation", org?.name ?? "Organisation"],
      ["Generated", new Date().toISOString().slice(0, 10)],
      [
        "Certification readiness",
        `${ws.readiness.overall}% (${BAND_LABEL[ws.readiness.band] ?? ws.readiness.band})`,
      ],
      ["Certification stage", ws.certStage],
      [
        "Statement of Applicability",
        `${ws.soa.implemented}/${ws.soa.applicable} implemented (${ws.soa.implementedPct}%), ${ws.soa.completenessPct}% documented`,
      ],
      ["Clause conformance (4–10)", `${ws.clausePct}%`],
      [
        "Risk register",
        `${ws.risk.open} open · ${ws.risk.coveragePct}% treatment coverage`,
      ],
      [
        "Stage 1 / Stage 2 readiness",
        `${ws.stage1.passed}/${ws.stage1.total}${ws.stage1.ready ? " (ready)" : ""} · ${ws.stage2.passed}/${ws.stage2.total}${ws.stage2.ready ? " (ready)" : ""}`,
      ],
      ...(pack
        ? [
            [
              "Evidence coverage",
              `${pack.evidencePct}% (${pack.staleEvidence} stale)`,
            ] as Cell[],
            [
              "Open nonconformities",
              `${pack.openNonconformities} (${pack.openMajorNonconformities} major/high)`,
            ] as Cell[],
          ]
        : []),
      [],
      ["Register", "Rows"],
      ...registerSheets.map((s): Cell[] => [
        s.name,
        Math.max(0, s.rows.length - 1),
      ]),
    ],
  };

  return buildXlsx([summary, ...registerSheets]);
}
