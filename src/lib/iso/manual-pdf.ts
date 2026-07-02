// ISO/IEC 27001:2022 ISMS Manual (PDF) — the apex clause-7.5 document. Renders
// the clause-ordered sections from the pure manual.ts model via the shared
// createCursor layout (so the output is pdftotext-extractable). ISO clause
// numbers are used by fair reference; normative text is paraphrased.

import { PDFDocument, StandardFonts } from "pdf-lib";
import { createCursor, PDF_INK, PDF_MUTED, PDF_NAVY } from "@/lib/pdf/layout";
import type { IsmsManual } from "./manual";

export type ManualPdfInput = {
  org: string;
  generatedAt: string;
  ai: boolean;
  manual: IsmsManual;
};

export async function buildIsmsManualPdf(
  d: ManualPdfInput,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const c = createCursor(pdf, font, bold);
  const { M } = c;

  // ── Masthead ──
  c.text("ISO/IEC 27001:2022", M, 20, bold, PDF_NAVY);
  c.y -= 22;
  c.text("Information Security Management System Manual", M, 13, font, PDF_INK);
  c.y -= 16;
  c.text(
    `${d.org} · clause 7.5 · generated ${d.generatedAt.slice(0, 10)}${
      d.ai ? " · AI-refined" : ""
    }`,
    M,
    9.5,
    font,
    PDF_MUTED,
  );
  c.y -= 6;

  for (const s of d.manual.sections) {
    c.section(s.heading);
    // Preserve intentional paragraph breaks (e.g. the draft-scope note).
    for (const para of s.body.split(/\n{2,}/)) {
      const t = para.trim();
      if (t) c.paragraph(t, 9.5, PDF_INK);
    }
  }

  return pdf.save();
}
