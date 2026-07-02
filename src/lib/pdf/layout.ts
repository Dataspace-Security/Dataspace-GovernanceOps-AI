/**
 * Shared PDF layout primitives for the StandardFonts (WinAnsi) report builders.
 *
 * Every builder in src/lib/{iso,compliance,sebi,ai} previously re-declared the
 * same colour palette + tone() helper, and the A4 "cursor" idiom (a mutable
 * page + y, with text/right/ensure/section/metric/paragraph helpers closing over
 * them). This module hosts both so the builders share one implementation.
 *
 * All text drawing routes through winAnsi() — pdf-lib StandardFonts only support
 * cp1252, so an unsanitised non-WinAnsi char throws at draw OR measure time and
 * 500s the export. See src/lib/pdf/winansi.ts.
 */

import { rgb, type PDFDocument, type PDFFont, type PDFPage } from "pdf-lib";
import { winAnsi } from "./winansi";

// ── Shared palette (identical RGB across every report builder) ──
export const PDF_INK = rgb(0.09, 0.11, 0.17);
export const PDF_MUTED = rgb(0.42, 0.45, 0.52);
export const PDF_NAVY = rgb(0.094, 0.157, 0.298);
export const PDF_OK = rgb(0.16, 0.49, 0.31);
export const PDF_WARN = rgb(0.78, 0.55, 0.12);
export const PDF_BAD = rgb(0.78, 0.2, 0.18);
export const PDF_LINE = rgb(0.85, 0.87, 0.9);
export const PDF_BARBG = rgb(0.91, 0.93, 0.95);
export const PDF_WHITE = rgb(1, 1, 1);

/** Red/amber/green by percentage: >=80 ok, >=50 warn, else bad. */
export const toneColor = (pct: number) =>
  pct >= 80 ? PDF_OK : pct >= 50 ? PDF_WARN : PDF_BAD;

export type PdfColor = ReturnType<typeof rgb>;

export type CursorOptions = {
  /** Page width (default A4 portrait point width). */
  width?: number;
  /** Page height (default A4 portrait point height). */
  height?: number;
  /** Page margin in points (default 48). */
  margin?: number;
};

/**
 * A4-portrait cursor over a PDFDocument: owns the current page + baseline `y`
 * and provides the text/section/metric/bar/paragraph helpers shared by the
 * report builders. `page`/`y` are exposed via accessors so callers can also draw
 * bespoke content (rectangles, tables) at the current position; `c.y -= n` works
 * through the getter+setter pair.
 */
export type PdfCursor = {
  readonly W: number;
  readonly H: number;
  readonly M: number;
  /** Current page (changes after ensure()/addPage()). */
  readonly page: PDFPage;
  /** Current baseline; assignable (`c.y -= 12`). */
  y: number;
  /** Draw left-aligned text at x on the current baseline (winAnsi-sanitised). */
  text: (
    s: string,
    x: number,
    size: number,
    f?: PDFFont,
    color?: PdfColor,
  ) => void;
  /** Draw right-aligned text ending at xr (winAnsi-sanitised). */
  right: (
    s: string,
    xr: number,
    size: number,
    f?: PDFFont,
    color?: PdfColor,
  ) => void;
  /** Start a new page if `need` points don't fit above the bottom margin. */
  ensure: (need: number) => void;
  /** Navy section banner with white title; advances the cursor. */
  section: (title: string) => void;
  /** Label (muted, left) + value (bold, right) row with a hairline rule. */
  metric: (label: string, value: string, color?: PdfColor) => void;
  /** Labelled progress bar tinted by toneColor(pct), with a right-aligned sub. */
  bar: (label: string, pct: number, sub: string) => void;
  /** Single line truncated with an ellipsis to fit maxW (winAnsi-sanitised). */
  truncate: (raw: string, size: number, maxW: number, f?: PDFFont) => string;
  /** Greedy word-wrapped paragraph at the content width; hard-breaks long tokens. */
  paragraph: (raw: string, size?: number, color?: PdfColor) => void;
  /** Force a fresh page and reset the baseline to the top margin. */
  addPage: () => PDFPage;
};

export function createCursor(
  pdf: PDFDocument,
  font: PDFFont,
  bold: PDFFont,
  opts: CursorOptions = {},
): PdfCursor {
  const W = opts.width ?? 595.28;
  const H = opts.height ?? 841.89;
  const M = opts.margin ?? 48;
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;

  const text = (
    s: string,
    x: number,
    size: number,
    f: PDFFont = font,
    color: PdfColor = PDF_INK,
  ) => page.drawText(winAnsi(s), { x, y, size, font: f, color });

  const right = (
    s: string,
    xr: number,
    size: number,
    f: PDFFont = font,
    color: PdfColor = PDF_INK,
  ) => {
    const t = winAnsi(s);
    const w = f.widthOfTextAtSize(t, size);
    page.drawText(t, { x: xr - w, y, size, font: f, color });
  };

  const ensure = (need: number) => {
    if (y - need < M) {
      page = pdf.addPage([W, H]);
      y = H - M;
    }
  };

  const section = (title: string) => {
    ensure(40);
    y -= 18;
    page.drawRectangle({
      x: M,
      y: y - 4,
      width: W - 2 * M,
      height: 22,
      color: PDF_NAVY,
    });
    page.drawText(winAnsi(title), {
      x: M + 8,
      y: y + 2,
      size: 11,
      font: bold,
      color: PDF_WHITE,
    });
    y -= 22;
  };

  const metric = (label: string, value: string, color: PdfColor = PDF_INK) => {
    ensure(20);
    y -= 16;
    text(label, M, 10, font, PDF_MUTED);
    right(value, W - M, 10, bold, color);
    page.drawLine({
      start: { x: M, y: y - 5 },
      end: { x: W - M, y: y - 5 },
      thickness: 0.5,
      color: PDF_LINE,
    });
    y -= 4;
  };

  const bar = (label: string, pct: number, sub: string) => {
    ensure(34);
    y -= 14;
    text(label, M, 9.5, font, PDF_INK);
    right(sub, W - M, 9, font, PDF_MUTED);
    y -= 10;
    const bw = W - 2 * M;
    page.drawRectangle({ x: M, y, width: bw, height: 6, color: PDF_BARBG });
    page.drawRectangle({
      x: M,
      y,
      width: Math.max(0, Math.min(1, pct / 100)) * bw,
      height: 6,
      color: toneColor(pct),
    });
    y -= 8;
  };

  const truncate = (
    raw: string,
    size: number,
    maxW: number,
    f: PDFFont = font,
  ) => {
    const s = winAnsi(raw);
    if (f.widthOfTextAtSize(s, size) <= maxW) return s;
    let out = s;
    while (out.length > 1 && f.widthOfTextAtSize(out + "…", size) > maxW)
      out = out.slice(0, -1);
    return out + "…";
  };

  const paragraph = (raw: string, size = 9.5, color: PdfColor = PDF_INK) => {
    const maxW = W - 2 * M;
    const fits = (t: string) =>
      font.widthOfTextAtSize(winAnsi(t), size) <= maxW;
    let line = "";
    const draw = (t: string) => {
      ensure(size + 4);
      y -= size + 3;
      text(t, M, size, font, color);
    };
    const flush = () => {
      if (line) {
        draw(line);
        line = "";
      }
    };
    for (const word of raw.split(/\s+/).filter(Boolean)) {
      // A single token too wide for a line (e.g. a long URL) is hard-broken by
      // character so it never overflows the page edge.
      if (!fits(word)) {
        flush();
        let chunk = "";
        for (const ch of word) {
          if (chunk && !fits(chunk + ch)) {
            draw(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        line = chunk; // carry the remainder so the next word can append
        continue;
      }
      const trial = line ? `${line} ${word}` : word;
      if (fits(trial)) {
        line = trial;
      } else {
        flush();
        line = word;
      }
    }
    flush();
  };

  const addPage = () => {
    page = pdf.addPage([W, H]);
    y = H - M;
    return page;
  };

  return {
    W,
    H,
    M,
    get page() {
      return page;
    },
    get y() {
      return y;
    },
    set y(v: number) {
      y = v;
    },
    text,
    right,
    ensure,
    section,
    metric,
    bar,
    truncate,
    paragraph,
    addPage,
  };
}
