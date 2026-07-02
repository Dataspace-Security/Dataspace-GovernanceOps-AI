// ISO/IEC 27001:2022 clause 9.3 management review minutes (PDF). Renders the
// minutes assembled by the pure mr-minutes.ts model via the shared createCursor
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
} from "@/lib/pdf/layout";
import type { MrMinutes } from "./mr-minutes";

export type MrMinutesPdfInput = {
  org: string;
  generatedAt: string;
  heldOn: string | null;
  attendees: string;
  minutes: MrMinutes;
};

export async function buildMrMinutesPdf(
  d: MrMinutesPdfInput,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const c = createCursor(pdf, font, bold);
  const { M } = c;
  const m = d.minutes;
  const s = m.summary;

  // ── Masthead ──
  c.text("ISO/IEC 27001:2022", M, 20, bold, PDF_NAVY);
  c.y -= 22;
  c.text("Management Review Minutes (clause 9.3)", M, 13, font, PDF_INK);
  c.y -= 16;
  c.text(
    `${d.org}${
      d.heldOn ? ` · held ${d.heldOn}` : ""
    } · generated ${d.generatedAt.slice(0, 10)}`,
    M,
    9.5,
    font,
    PDF_MUTED,
  );
  c.y -= 6;

  // ── Meeting ──
  c.section("Meeting");
  c.metric("Held on", d.heldOn ?? "not recorded", PDF_INK);
  c.metric("Attendees", d.attendees.trim() || "not recorded", PDF_INK);
  c.metric(
    "Inputs reviewed (9.3.2)",
    `${s.inputsCovered}/${s.inputsTotal} (${s.inputsCoveredPct}%)`,
    s.inputsCoveredPct >= 100 ? PDF_OK : PDF_WARN,
  );
  c.metric(
    "Outputs (9.3.3)",
    `${s.decisions} decision(s) · ${s.actions} action(s) · ${s.openActions} open`,
    s.openActions > 0 ? PDF_WARN : PDF_OK,
  );

  // ── Inputs considered (9.3.2) ──
  c.section("Inputs considered (clause 9.3.2)");
  for (const inp of m.inputsConsidered) {
    c.metric(
      inp.label,
      inp.covered ? "reviewed" : "not reviewed",
      inp.covered ? PDF_OK : PDF_WARN,
    );
  }

  // ── Decisions ──
  c.section("Decisions (clause 9.3.3)");
  if (m.decisions.length === 0) {
    c.paragraph("No decisions were recorded.", 9.5, PDF_MUTED);
  } else {
    for (const it of m.decisions) c.paragraph(`• ${it.text}`, 9.5, PDF_INK);
  }

  // ── Actions ──
  c.section("Actions (clause 9.3.3)");
  if (m.actions.length === 0) {
    c.paragraph("No actions were recorded.", 9.5, PDF_MUTED);
  } else {
    for (const it of m.actions) {
      const meta: string[] = [];
      if (it.ownerRole?.trim()) meta.push(`Owner: ${it.ownerRole.trim()}`);
      if (it.dueDate?.trim()) meta.push(`Due: ${it.dueDate.trim()}`);
      meta.push(`Status: ${it.status}`);
      c.paragraph(`• ${it.text}`, 9.5, PDF_INK);
      c.paragraph(meta.join(" · "), 8.5, PDF_MUTED);
    }
  }

  // ── Narrative sections (incl. conclusion) ──
  for (const sec of m.sections) {
    c.section(sec.heading);
    for (const para of sec.body.split(/\n{2,}/)) {
      const t = para.trim();
      if (t) c.paragraph(t, 9.5, PDF_INK);
    }
  }

  return pdf.save();
}
