/**
 * Invoice PDF generator.
 *
 * Produces a professional A4 invoice for billing events using pdf-lib
 * StandardFonts (Helvetica family). All user-supplied text is run through
 * winAnsi() before drawing so no WinAnsi-encoding errors surface on
 * non-ASCII characters. See src/lib/pdf/winansi.ts.
 */

import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import { winAnsi } from "@/lib/pdf/winansi";

// ── Colours ───────────────────────────────────────────────────────────────────

const INK = rgb(0.09, 0.11, 0.17);
const MUTED = rgb(0.42, 0.45, 0.52);
const NAVY = rgb(0.094, 0.157, 0.298);
const WHITE = rgb(1, 1, 1);
const HAIR = rgb(0.74, 0.77, 0.81);

// Status colour coding
const STATUS_COLORS: Record<string, ReturnType<typeof rgb>> = {
  paid: rgb(0.16, 0.49, 0.31),
  issued: rgb(0.12, 0.37, 0.65),
  draft: rgb(0.5, 0.5, 0.5),
  void: rgb(0.6, 0.6, 0.6),
};

// ── Input types ───────────────────────────────────────────────────────────────

export interface InvoicePDFInput {
  invoice: {
    id: string;
    invoiceNumber: string;
    status: string;
    amountPaise: number;
    currency: string;
    periodStart: Date;
    periodEnd: Date;
    paidAt: Date | null;
    createdAt: Date;
  };
  plan: {
    name: string;
    key: string;
  };
  org: {
    name: string;
    billingEmail: string | null;
  };
  subscription: {
    id: string;
    billingCycle: string;
    currentPeriodEnd: Date | null;
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Format a number of paise into a human-readable currency string. */
function formatPaise(paise: number, currency: string): string {
  const rupees = paise / 100;
  const sym = currency === "INR" ? "₹" : currency;
  return `${sym} ${rupees.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Format a Date for display. */
function fmtDate(d: Date): string {
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Pad a string to the left. */
function lpad(s: string, len: number): string {
  return s.padStart(len, "0");
}

// ── PDF generation ────────────────────────────────────────────────────────────

export async function generateInvoicePDF(input: InvoicePDFInput): Promise<Uint8Array> {
  const { invoice, plan, org, subscription } = input;

  const W = 595.28; // A4 width in points
  const H = 841.89; // A4 height in points
  const M = 50; // margin
  const CW = W - 2 * M; // content width

  const pdf = await PDFDocument.create();
  const page: PDFPage = pdf.addPage([W, H]);

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // Shortcuts for drawing text (all text is winAnsi-sanitised).
  const drawText = (
    s: string,
    x: number,
    y: number,
    size: number,
    f: typeof font = font,
    color: ReturnType<typeof rgb> = INK,
  ) =>
    page.drawText(winAnsi(s), { x, y, size, font: f, color });

  const measureWidth = (s: string, size: number, f: typeof font = font) =>
    f.widthOfTextAtSize(winAnsi(s), size);

  const hline = (x1: number, x2: number, y: number, thickness = 0.6) =>
    page.drawLine({
      start: { x: x1, y },
      end: { x: x2, y },
      color: HAIR,
      thickness,
    });

  // ── 1. Masthead (navy band) ──────────────────────────────────────────────────

  const bandH = 72;
  page.drawRectangle({
    x: 0,
    y: H - bandH,
    width: W,
    height: bandH,
    color: NAVY,
  });

  drawText("Dataspace Security", M + 8, H - 34, 24, bold, WHITE);
  drawText("GovernanceOps AI Platform", M + 8, H - 56, 11, font, rgb(0.72, 0.78, 0.88));

  // ── 2. Invoice metadata (top-right) ─────────────────────────────────────────

  let y = H - bandH - 28;

  drawText("Invoice", W - M, y, 14, bold, INK);
  y -= 22;
  drawText(`Invoice #:  ${invoice.invoiceNumber}`, W - M, y, 9.5, font, MUTED);
  y -= 13;
  drawText(`Date:  ${fmtDate(invoice.createdAt)}`, W - M, y, 9.5, font, MUTED);
  y -= 13;

  // Status badge
  const statusText = invoice.status.toUpperCase();
  const statusCol = STATUS_COLORS[invoice.status.toLowerCase()] || MUTED;
  const statusW = measureWidth(statusText, 8, bold) + 16;
  page.drawRectangle({
    x: W - M - statusW,
    y: y - 3,
    width: statusW,
    height: 14,
    color: statusCol,
  });
  drawText(statusText, W - M - statusW + 8, y, 8, bold, WHITE);

  // ── 3. Bill-to section ───────────────────────────────────────────────────────

  y -= 40;
  hline(M, W - M, y, 0.8);
  y -= 18;
  drawText("BILL TO", M, y, 9, bold, MUTED);
  y -= 14;
  drawText(org.name, M, y, 11, bold, INK);
  y -= 14;
  if (org.billingEmail) {
    drawText(org.billingEmail, M, y, 9.5, font, INK);
    y -= 14;
  }
  drawText("Organisation ID: " + invoice.id, M, y, 9, font, MUTED);

  // ── 4. Line items table ──────────────────────────────────────────────────────

  y -= 28;
  hline(M, W - M, y, 0.8);
  y -= 6;

  // Table header row
  const colX = [M, M + 260, M + 400, W - M];
  drawText("Description", colX[0], y, 9, bold, MUTED);
  drawText("Billing Cycle", colX[1], y, 9, bold, MUTED);
  drawText("Amount", colX[3], y, 9, bold, MUTED);
  y -= 14;

  hline(M, W - M, y, 0.4);
  y -= 6;

  // Line item row
  const lineDesc = `${plan.name}  (${plan.key})`;
  drawText(lineDesc, colX[0], y, 10, bold, INK);
  drawText(
    subscription.billingCycle.charAt(0).toUpperCase() + subscription.billingCycle.slice(1),
    colX[1],
    y,
    10,
    font,
    INK,
  );
  drawText(
    formatPaise(invoice.amountPaise, invoice.currency),
    colX[3],
    y,
    10,
    bold,
    INK,
  );
  y -= 18;

  hline(M, W - M, y, 0.4);
  y -= 6;

  // ── 5. Totals ───────────────────────────────────────────────────────────────

  const subtotal = invoice.amountPaise;
  const tax = 0; // 0% tax for now
  const total = subtotal + tax;

  drawText("Subtotal", colX[2], y, 10, font, MUTED);
  drawText(formatPaise(subtotal, invoice.currency), colX[3], y, 10, font, INK);
  y -= 16;

  drawText("Tax (0%)", colX[2], y, 10, font, MUTED);
  drawText(formatPaise(tax, invoice.currency), colX[3], y, 10, font, INK);
  y -= 14;

  hline(M, W - M, y, 0.8);
  y -= 18;

  drawText("TOTAL", colX[2], y, 12, bold, INK);
  drawText(formatPaise(total, invoice.currency), colX[3], y, 12, bold, INK);
  y -= 22;

  hline(M, W - M, y, 0.8);
  y -= 20;

  // ── 6. Billing period ───────────────────────────────────────────────────────

  drawText(
    `Billing period: ${fmtDate(invoice.periodStart)} to ${fmtDate(invoice.periodEnd)}`,
    M,
    y,
    9.5,
    font,
    MUTED,
  );
  y -= 14;

  if (invoice.paidAt) {
    drawText(`Paid on: ${fmtDate(invoice.paidAt)}`, M, y, 9.5, font, MUTED);
    y -= 14;
  }

  // ── 7. Footer ───────────────────────────────────────────────────────────────

  const footY = M + 10;
  page.drawLine({
    start: { x: M, y: M + 22 },
    end: { x: W - M, y: M + 22 },
    color: HAIR,
    thickness: 0.6,
  });
  drawText(
    "Thank you for your business",
    W / 2 - measureWidth("Thank you for your business", 9) / 2,
    footY,
    9,
    font,
    MUTED,
  );

  // ── Page number ─────────────────────────────────────────────────────────────

  const pageLabel = "Page 1 of 1";
  drawText(
    pageLabel,
    W - M - measureWidth(pageLabel, 8),
    footY,
    8,
    font,
    MUTED,
  );

  return pdf.save();
}
