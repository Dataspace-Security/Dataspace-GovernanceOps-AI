// ISO/IEC 27001:2022 clause 9.2 internal audit report (PDF). Renders the
// report assembled by the pure ia-report.ts model via the shared createCursor
// layout (so the output is pdftotext-extractable). ISO clause numbers used by
// fair reference; normative text is paraphrased.

import { PDFDocument, StandardFonts } from "pdf-lib";
import {
  createCursor,
  PDF_INK,
  PDF_MUTED,
  PDF_NAVY,
  PDF_OK,
  PDF_WARN,
  PDF_BAD,
} from "@/lib/pdf/layout";
import { iaTypeLabel, type IaReport } from "./ia-report";

export type IaReportPdfInput = {
  org: string;
  generatedAt: string;
  auditorName: string | null;
  conductedDate: string | null;
  auditStatus: string;
  programmeYear: number | null;
  report: IaReport;
};

const typeColor = (t: string) =>
  t === "major" ? PDF_BAD : t === "minor" ? PDF_WARN : PDF_NAVY;

export async function buildIaReportPdf(
  d: IaReportPdfInput,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const c = createCursor(pdf, font, bold);
  const { M } = c;
  const r = d.report;

  // ── Masthead ──
  c.text("ISO/IEC 27001:2022", M, 20, bold, PDF_NAVY);
  c.y -= 22;
  c.text("Internal Audit Report (clause 9.2)", M, 13, font, PDF_INK);
  c.y -= 16;
  c.text(
    `${d.org}${
      d.programmeYear ? ` · ${d.programmeYear} programme` : ""
    } · generated ${d.generatedAt.slice(0, 10)}`,
    M,
    9.5,
    font,
    PDF_MUTED,
  );
  c.y -= 6;

  // ── Identification ──
  c.section("Audit identification");
  c.metric("Audit", r.title.replace(/^Internal audit report — /, ""), PDF_NAVY);
  c.metric("Conducted", d.conductedDate ?? "not recorded", PDF_INK);
  c.metric("Auditor", d.auditorName ?? "not recorded", PDF_INK);
  c.metric("Stage", d.auditStatus, PDF_INK);

  // ── Results summary ──
  const s = r.summary;
  c.section("Summary of results");
  c.metric("Findings", String(s.total), PDF_NAVY);
  c.metric(
    "Major nonconformities",
    String(s.major),
    s.major > 0 ? PDF_BAD : PDF_OK,
  );
  c.metric(
    "Minor nonconformities",
    String(s.minor),
    s.minor > 0 ? PDF_WARN : PDF_OK,
  );
  c.metric(
    "Observations / opportunities",
    `${s.observations} / ${s.opportunities}`,
    PDF_NAVY,
  );
  c.metric(
    "Open / closed",
    `${s.open} / ${s.closed}`,
    s.open > 0 ? PDF_WARN : PDF_OK,
  );

  // ── Narrative sections ──
  for (const sec of r.sections) {
    c.section(sec.heading);
    for (const para of sec.body.split(/\n{2,}/)) {
      const t = para.trim();
      if (t) c.paragraph(t, 9.5, PDF_INK);
    }
  }

  // ── Findings detail ──
  c.section("Findings & corrective action");
  if (r.findings.length === 0) {
    c.paragraph("No findings were recorded for this audit.", 9.5, PDF_MUTED);
  } else {
    for (const f of r.findings) {
      const head = `${iaTypeLabel(f.type)}${
        f.controlCode ? ` · ${f.controlCode}` : ""
      } · ${f.status}`;
      c.text(head, M, 9.5, bold, typeColor(f.type));
      c.y -= 13;
      c.paragraph(f.description, 9, PDF_INK);
      const capa: string[] = [];
      if (f.correction?.trim()) capa.push(`Correction: ${f.correction.trim()}`);
      if (f.rootCause?.trim()) capa.push(`Root cause: ${f.rootCause.trim()}`);
      if (f.action?.trim()) capa.push(`Action: ${f.action.trim()}`);
      const meta: string[] = [];
      if (f.ownerRole?.trim()) meta.push(`Owner: ${f.ownerRole.trim()}`);
      if (f.dueDate?.trim()) meta.push(`Due: ${f.dueDate.trim()}`);
      for (const line of capa) c.paragraph(line, 8.5, PDF_MUTED);
      if (meta.length) c.paragraph(meta.join(" · "), 8.5, PDF_MUTED);
      c.y -= 4;
    }
  }

  return pdf.save();
}
