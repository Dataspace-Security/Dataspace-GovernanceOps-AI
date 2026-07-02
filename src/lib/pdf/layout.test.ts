import { describe, it, expect } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { toneColor, createCursor, PDF_OK, PDF_WARN, PDF_BAD } from "./layout";

describe("pdf/layout toneColor", () => {
  it("maps percentage to ok/warn/bad bands", () => {
    expect(toneColor(100)).toBe(PDF_OK);
    expect(toneColor(80)).toBe(PDF_OK);
    expect(toneColor(79)).toBe(PDF_WARN);
    expect(toneColor(50)).toBe(PDF_WARN);
    expect(toneColor(49)).toBe(PDF_BAD);
    expect(toneColor(0)).toBe(PDF_BAD);
  });
});

describe("pdf/layout createCursor", () => {
  it("draws helpers and produces a valid PDF", async () => {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const c = createCursor(pdf, font, bold);
    expect(c.W).toBeCloseTo(595.28);
    c.text("Hello", c.M, 12);
    c.section("Section title");
    c.metric("Label", "Value", PDF_OK);
    c.bar("Coverage", 73, "73%");
    c.paragraph("Some wrapped paragraph text that should fit on the page.");
    const bytes = await pdf.save();
    expect(bytes.byteLength).toBeGreaterThan(0);
    expect(pdf.getPageCount()).toBe(1);
  });

  it("sanitises non-WinAnsi text instead of throwing", async () => {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const c = createCursor(pdf, font, bold);
    // emoji + CJK + ≤ would throw if drawn raw with a StandardFont
    expect(() => {
      c.section("Café ☕ 中文 ≤99%");
      c.metric("José ≥", "≤ x");
      c.paragraph("Mixed ☕ 中文 ≤ content ".repeat(20));
    }).not.toThrow();
    const bytes = await pdf.save();
    expect(bytes.byteLength).toBeGreaterThan(0);
  });

  it("ensure() adds a page when content overflows", async () => {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const c = createCursor(pdf, font, bold);
    for (let i = 0; i < 80; i++) c.metric(`Row ${i}`, String(i));
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });
});
