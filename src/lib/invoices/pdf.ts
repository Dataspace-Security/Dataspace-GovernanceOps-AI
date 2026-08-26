/**
 * Invoice PDF generator.
 *
 * Produces a professional A4 invoice for billing events using pdf-lib
 * StandardFonts (Helvetica family). All user-supplied text is run through
 * winAnsi() before drawing so no WinAnsi-encoding errors surface on
 * non-ASCII characters. See src/lib/pdf/winansi.ts.
 *
 * Note: Helvetica cannot draw ₹ — amounts use "Rs." for INR.
 */

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { winAnsi } from "@/lib/pdf/winansi";

// ── Colours ───────────────────────────────────────────────────────────────────

const INK = rgb(0.09, 0.11, 0.17);
const MUTED = rgb(0.42, 0.45, 0.52);
const NAVY = rgb(0.094, 0.157, 0.298);
const WHITE = rgb(1, 1, 1);
const HAIR = rgb(0.74, 0.77, 0.81);
const ROW_BG = rgb(0.97, 0.98, 0.99);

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
    id?: string;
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

/** Format paise for PDF (WinAnsi-safe — no ₹ glyph). */
export function formatPaise(paise: number, currency: string): string {
  const rupees = paise / 100;
  const amount = rupees.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (currency === "INR") return `Rs. ${amount}`;
  return `${currency} ${amount}`;
}

/** Format a Date for display (ASCII-safe month names). */
function fmtDate(d: Date): string {
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ── PDF generation ────────────────────────────────────────────────────────────

export async function generateInvoicePDF(
  input: InvoicePDFInput,
): Promise<Uint8Array> {
  const { invoice, plan, org, subscription } = input;

  const W = 595.28; // A4 width in points
  const H = 841.89; // A4 height in points
  const M = 48; // margin
  const right = W - M;

  const pdf = await PDFDocument.create();
  const page: PDFPage = pdf.addPage([W, H]);

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const drawText = (
    s: string,
    x: number,
    y: number,
    size: number,
    f: PDFFont = font,
    color: ReturnType<typeof rgb> = INK,
  ) => page.drawText(winAnsi(s), { x, y, size, font: f, color });

  const measureWidth = (s: string, size: number, f: PDFFont = font) =>
    f.widthOfTextAtSize(winAnsi(s), size);

  /** Draw text right-aligned so the trailing edge sits at `rightX`. */
  const drawRight = (
    s: string,
    rightX: number,
    y: number,
    size: number,
    f: PDFFont = font,
    color: ReturnType<typeof rgb> = INK,
  ) => {
    const w = measureWidth(s, size, f);
    drawText(s, rightX - w, y, size, f, color);
  };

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

  drawText("Dataspace Security", M, H - 34, 22, bold, WHITE);
  drawText(
    "GovernanceOps AI Platform",
    M,
    H - 54,
    11,
    font,
    rgb(0.72, 0.78, 0.88),
  );

  // ── 2. Invoice metadata (top-right, right-aligned) ───────────────────────────

  let y = H - bandH - 28;

  drawRight("Invoice", right, y, 16, bold, INK);
  y -= 20;
  drawRight(`Invoice #: ${invoice.invoiceNumber}`, right, y, 9.5, font, MUTED);
  y -= 14;
  drawRight(`Date: ${fmtDate(invoice.createdAt)}`, right, y, 9.5, font, MUTED);
  y -= 16;

  // Status badge (anchored to the right)
  const statusText = invoice.status.toUpperCase();
  const statusCol = STATUS_COLORS[invoice.status.toLowerCase()] || MUTED;
  const statusW = measureWidth(statusText, 8, bold) + 16;
  page.drawRectangle({
    x: right - statusW,
    y: y - 3,
    width: statusW,
    height: 14,
    color: statusCol,
  });
  drawText(statusText, right - statusW + 8, y, 8, bold, WHITE);

  // ── 3. Bill-to section ───────────────────────────────────────────────────────

  y -= 36;
  hline(M, right, y, 0.8);
  y -= 18;
  drawText("BILL TO", M, y, 9, bold, MUTED);
  y -= 14;
  drawText(org.name, M, y, 11, bold, INK);
  y -= 14;
  if (org.billingEmail) {
    drawText(org.billingEmail, M, y, 9.5, font, INK);
    y -= 14;
  }
  if (org.id) {
    drawText(`Organisation ID: ${org.id}`, M, y, 8.5, font, MUTED);
    y -= 14;
  }

  // ── 4. Line items table ──────────────────────────────────────────────────────

  y -= 16;
  hline(M, right, y, 0.8);
  y -= 4;

  // Column anchors: description left, cycle mid, amount right-aligned
  const descX = M;
  const cycleX = M + 280;
  const amountRight = right;

  // Header background
  page.drawRectangle({
    x: M,
    y: y - 12,
    width: right - M,
    height: 18,
    color: ROW_BG,
  });
  y -= 8;
  drawText("Description", descX + 4, y, 9, bold, MUTED);
  drawText("Billing Cycle", cycleX, y, 9, bold, MUTED);
  drawRight("Amount", amountRight - 4, y, 9, bold, MUTED);
  y -= 14;

  hline(M, right, y, 0.4);
  y -= 14;

  // Line item row
  const lineDesc = `${plan.name} (${plan.key})`;
  drawText(lineDesc, descX + 4, y, 10, bold, INK);
  drawText(
    subscription.billingCycle.charAt(0).toUpperCase() +
      subscription.billingCycle.slice(1),
    cycleX,
    y,
    10,
    font,
    INK,
  );
  drawRight(
    formatPaise(invoice.amountPaise, invoice.currency),
    amountRight - 4,
    y,
    10,
    bold,
    INK,
  );
  y -= 16;

  hline(M, right, y, 0.4);
  y -= 18;

  // ── 5. Totals (right column) ─────────────────────────────────────────────────

  const subtotal = invoice.amountPaise;
  const tax = 0;
  const total = subtotal + tax;
  const labelX = M + 340;

  drawText("Subtotal", labelX, y, 10, font, MUTED);
  drawRight(
    formatPaise(subtotal, invoice.currency),
    amountRight - 4,
    y,
    10,
    font,
    INK,
  );
  y -= 15;

  drawText("Tax (0%)", labelX, y, 10, font, MUTED);
  drawRight(
    formatPaise(tax, invoice.currency),
    amountRight - 4,
    y,
    10,
    font,
    INK,
  );
  y -= 12;

  hline(labelX, right, y, 0.8);
  y -= 16;

  drawText("TOTAL", labelX, y, 12, bold, INK);
  drawRight(
    formatPaise(total, invoice.currency),
    amountRight - 4,
    y,
    12,
    bold,
    INK,
  );
  y -= 20;

  hline(M, right, y, 0.8);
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
    end: { x: right, y: M + 22 },
    color: HAIR,
    thickness: 0.6,
  });
  const thanks = "Thank you for your business";
  drawText(
    thanks,
    W / 2 - measureWidth(thanks, 9) / 2,
    footY,
    9,
    font,
    MUTED,
  );

  const pageLabel = "Page 1 of 1";
  drawRight(pageLabel, right, footY, 8, font, MUTED);

  return pdf.save();
}
