/**
 * SEBI report PDF renderers (Phase 6, SEBI-P6.6) — board-ready PDF versions of
 * the CCI report (Annexure-K) and the Board / audit-committee cyber-resilience
 * report. Uses pdf-lib (same dependency as the DPDP audit pack). The CSV exports
 * remain the machine-readable default; these are the formatted documents.
 */

import {
  PDFDocument,
  StandardFonts,
  rgb,
  LineCapStyle,
  type PDFPage,
} from "pdf-lib";
import { winAnsi } from "@/lib/pdf/winansi";
import { CCI_BANDS, cciBand, type CciBand } from "./cci";

type Color = ReturnType<typeof rgb>;

const INK = rgb(0.09, 0.11, 0.17);
const MUTED = rgb(0.42, 0.45, 0.52);
const W = 595;
const H = 842;
const M = 50;

// Map of common smart-punctuation / dash / minus codepoints to their ASCII
// equivalents (declared by hex codepoint so the source stays pure ASCII).
const ASCII_FOLD = new Map<number, string>([
  [0x2018, "'"],
  [0x2019, "'"],
  [0x201a, "'"],
  [0x201b, "'"], // single quotes
  [0x201c, '"'],
  [0x201d, '"'],
  [0x201e, '"'],
  [0x201f, '"'], // double quotes
  [0x2010, "-"],
  [0x2011, "-"],
  [0x2012, "-"],
  [0x2013, "-"], // hyphens / dashes
  [0x2014, "-"],
  [0x2015, "-"],
  [0x2212, "-"],
  [0xfe58, "-"], // em / bar / minus
  [0xfe63, "-"],
  [0xff0d, "-"], // small + fullwidth hyphen-minus
]);

// Normalize text for the WinAnsi standard PDF fonts. Real org / auditor names
// arrive pasted from Word, registries and email and routinely carry smart
// punctuation, the full family of Unicode dashes, non-breaking / zero-width
// spaces and accented letters, none of which the standard fonts can encode. We
// transliterate the common cases to ASCII (so "FY2024-25" keeps its hyphen and
// "O'Brien" keeps its apostrophe) and map any remaining non-ASCII to a single
// space rather than dropping it, so words never silently fuse on a signed
// declaration.
const clean = (s: string) => {
  let out = "";
  for (const ch of s.normalize("NFKD")) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0x0300 && cp <= 0x036f) continue; // combining marks (accents)
    if ((cp >= 0x200b && cp <= 0x200d) || cp === 0xfeff) continue; // zero-width
    const folded = ASCII_FOLD.get(cp);
    if (folded !== undefined) {
      out += folded;
    } else if (
      cp === 0x00a0 ||
      (cp >= 0x2000 && cp <= 0x200a) ||
      cp === 0x202f ||
      cp === 0x205f ||
      cp === 0x3000
    ) {
      out += " "; // Unicode spaces -> regular space
    } else if (cp >= 0x20 && cp <= 0x7e) {
      out += ch; // printable ASCII
    } else {
      out += " "; // any other non-ASCII -> space (preserve word boundaries)
    }
  }
  return out.replace(/ {2,}/g, " "); // collapse runs of spaces
};

export type CciReportPdfInput = {
  entityName: string;
  categoryLabel: string;
  index: number | null;
  band: string | null;
  scored: number;
  /** Per-CSCRF-function CCI index (0..100) for the bar chart. */
  byFunction: { label: string; index: number }[];
  /** [sNo, measureId, target, weightage] per parameter. */
  params: {
    sNo: number;
    measureId: string;
    target: number;
    weightage: number;
  }[];
  generatedAt: string;
};

/**
 * Cyber Capability Index (Annexure-K, Table 27) report as an executive dashboard:
 * a navy masthead, a KPI ribbon, a hero row (a semicircular band-gauge for the
 * overall index beside the six official maturity bands with the current band
 * highlighted), a per-CSCRF-function bar chart with the pass cut-off marked, and
 * a second page carrying the full 23-parameter measurement framework. The gauge
 * is drawn as thick round-capped line segments (no fragile SVG arcs); structure
 * is carried by position + printed values so it reads in black and white, and an
 * un-assessed RE still gets a calibrated dial, the full band scale and the
 * framework. pdf-lib primitives only; all copy is ASCII via clean().
 */
export async function buildCciReportPdf(
  d: CciReportPdfInput,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const CW = W - 2 * M; // 495
  const NAVY = rgb(0.094, 0.157, 0.298);
  const WHITE = rgb(1, 1, 1);
  const TINT = rgb(0.929, 0.941, 0.957);
  const HAIR = rgb(0.74, 0.77, 0.81);
  const BAR_FILL = rgb(0.16, 0.34, 0.56);
  const EMPTY_TRACK = rgb(0.8, 0.82, 0.86);
  const EMPTY_NUM = rgb(0.7, 0.72, 0.78);
  // Six-band ramp keyed by CciBand.key (Annexure-K Table 24); Fail -> Exceptional.
  const BAND: Record<string, Color> = {
    fail: rgb(0.78, 0.2, 0.18),
    bare_minimum: rgb(0.86, 0.45, 0.16),
    developing: rgb(0.9, 0.67, 0.15),
    manageable: rgb(0.62, 0.66, 0.2),
    optimal: rgb(0.27, 0.55, 0.3),
    exceptional: rgb(0.16, 0.42, 0.34),
  };
  const bandColor = (key: string) => BAND[key] ?? BAR_FILL;

  const pages: PDFPage[] = [];
  let page!: PDFPage; // assigned before any draw

  // --- shared draw kit (mirrors buildDeclarationPdf) ---
  const tw = (s: string, size: number, b?: boolean) =>
    (b ? bold : font).widthOfTextAtSize(winAnsi(clean(s)), size);
  const drawL = (
    s: string,
    x: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) =>
    page.drawText(winAnsi(clean(s)), {
      x,
      y: yy,
      size,
      font: b ? bold : font,
      color: col,
    });
  const drawC = (
    s: string,
    xc: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) => drawL(s, xc - tw(s, size, b) / 2, yy, size, col, b);
  const drawR = (
    s: string,
    xr: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) => drawL(s, xr - tw(s, size, b), yy, size, col, b);
  const hline = (x1: number, x2: number, yy: number, col: Color, t = 0.5) =>
    page.drawLine({
      start: { x: x1, y: yy },
      end: { x: x2, y: yy },
      color: col,
      thickness: t,
    });
  const vline = (x: number, y1: number, y2: number, col: Color, t = 0.5) =>
    page.drawLine({
      start: { x, y: y1 },
      end: { x, y: y2 },
      color: col,
      thickness: t,
    });
  const box = (
    x: number,
    yy: number,
    w: number,
    h: number,
    o: { fill?: Color; border?: Color; bw?: number },
  ) =>
    page.drawRectangle({
      x,
      y: yy,
      width: w,
      height: h,
      color: o.fill,
      borderColor: o.border,
      borderWidth: o.bw,
    });
  const wrap = (
    s: string,
    size: number,
    maxW: number,
    b?: boolean,
  ): string[] => {
    const words = clean(s).split(/\s+/).filter(Boolean);
    const out: string[] = [];
    let line = "";
    for (const word of words) {
      if (tw(word, size, b) > maxW) {
        if (line) {
          out.push(line);
          line = "";
        }
        let frag = "";
        for (const ch of word) {
          if (tw(frag + ch, size, b) > maxW && frag) {
            out.push(frag);
            frag = ch;
          } else frag += ch;
        }
        line = frag;
        continue;
      }
      const cand = line ? line + " " + word : word;
      if (tw(cand, size, b) <= maxW || !line) line = cand;
      else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
    return out.length ? out : [""];
  };
  const drawWrapped = (
    s: string,
    size: number,
    x: number,
    yTop: number,
    maxW: number,
    col: Color,
    leading: number,
    b?: boolean,
  ): number => {
    const ls = wrap(s, size, maxW, b);
    ls.forEach((ln, i) =>
      drawL(ln, x, yTop - i * leading - size, size, col, b),
    );
    return yTop - ls.length * leading;
  };
  const drawCenteredWrapped = (
    s: string,
    size: number,
    xc: number,
    yTop: number,
    maxW: number,
    col: Color,
    leading: number,
    b?: boolean,
  ): number => {
    const ls = wrap(s, size, maxW, b);
    ls.forEach((ln, i) =>
      drawC(ln, xc, yTop - i * leading - size, size, col, b),
    );
    return yTop - ls.length * leading;
  };
  const truncR = (
    s: string,
    maxW: number,
    size: number,
    b?: boolean,
  ): string => {
    let t = clean(s);
    if (tw(t, size, b) <= maxW) return t;
    while (t.length > 1 && tw(t + "..", size, b) > maxW) t = t.slice(0, -1);
    return t + "..";
  };

  // --- gauge / band math ---
  const clampN = (v: number) => Math.max(0, Math.min(100, v));
  const thetaOf = (v: number) => Math.PI * (1 - clampN(v) / 100);
  const polar = (cx: number, cy: number, r: number, th: number) => ({
    x: cx + r * Math.cos(th),
    y: cy + r * Math.sin(th),
  });
  const bandShort = (l: string) => l.replace(" Cybersecurity Maturity", "");
  const bandRange = (b: CciBand, j: number) =>
    j === 0
      ? `${b.min} - 100`
      : b.key === "fail"
        ? "0 - 50"
        : `${b.min} - ${CCI_BANDS[j - 1].min - 1}`;

  const assessed = d.index != null && d.scored > 0;
  const idx = clampN(d.index ?? 0);
  const curKey = assessed ? cciBand(idx).key : null;
  const byFn = d.byFunction ?? [];

  // ===================== PAGE 1 - DASHBOARD =====================
  page = pdf.addPage([W, H]);
  pages.push(page);

  // Masthead (full-bleed navy band).
  box(0, H - 70, W, 70, { fill: NAVY });
  // Reserve a fixed right-meta zone so the name (left) and meta (right) can never
  // collide on the shared top row; truncate each to its own budget.
  const RZONE = 200;
  const nameMax = CW - RZONE - 10;
  let nameSz = 16;
  if (tw(d.entityName, nameSz, true) > nameMax) nameSz = 14;
  if (tw(d.entityName, nameSz, true) > nameMax) nameSz = 12.5;
  drawL(
    truncR(d.entityName, nameMax, nameSz, true),
    M,
    H - 26,
    nameSz,
    WHITE,
    true,
  );
  drawL("SEBI Cyber Capability Index (CCI) Report", M, H - 44, 11, WHITE, true);
  drawL("Annexure-K - Table 27", M, H - 56, 8.5, WHITE);
  const catBudget = RZONE - tw("RE category - ", 8.5);
  drawR(
    "RE category - " + truncR(d.categoryLabel, catBudget, 8.5),
    W - M,
    H - 30,
    8.5,
    WHITE,
  );
  drawR("Generated - " + d.generatedAt, W - M, H - 42, 8.5, WHITE);
  drawR("Parameters scored - " + d.scored + " / 23", W - M, H - 54, 8.5, WHITE);

  // KPI ribbon (4 tiles).
  const ribbonTop = 756;
  const tH = 40;
  const gap = 10;
  const tW = (CW - 3 * gap) / 4;
  const kpiTile = (x: number, value: string, caption: string) => {
    box(x, ribbonTop - tH, tW, tH, { fill: TINT, border: HAIR, bw: 0.6 });
    let vs = 15;
    while (tw(value, vs, true) > tW - 12 && vs > 8) vs -= 0.5;
    drawC(value, x + tW / 2, ribbonTop - 19, vs, NAVY, true);
    drawC(
      caption.toUpperCase(),
      x + tW / 2,
      ribbonTop - tH + 8,
      7,
      MUTED,
      true,
    );
  };
  const tiles: [string, string][] = [
    [assessed ? String(idx) : "-", "CCI Index"],
    [
      assessed ? bandShort(d.band ?? cciBand(idx).label) : "Not assessed",
      "Maturity Band",
    ],
    [d.scored + " / 23", "Parameters Scored"],
    [assessed ? (idx > 50 ? "PASS" : "FAIL") : "-", "Pass Cut-off"],
  ];
  tiles.forEach((t, i) => kpiTile(M + i * (tW + gap), t[0], t[1]));

  // Hero left - semicircular band gauge.
  box(50, 508, 240, 192, { fill: TINT, border: HAIR, bw: 0.5 });
  drawC("Cyber Capability Index", 170, 688, 8.5, MUTED, true);
  const GCX = 170;
  const GCY = 582;
  const R_MID = 78;
  const RING_T = 24;
  const N = 72;
  for (let i = 0; i < N; i++) {
    const p0 = polar(GCX, GCY, R_MID, thetaOf((i / N) * 100));
    const p1 = polar(GCX, GCY, R_MID, thetaOf(((i + 1) / N) * 100));
    const vm = ((i + 0.5) / N) * 100;
    page.drawLine({
      start: p0,
      end: p1,
      color: assessed ? bandColor(cciBand(vm).key) : EMPTY_TRACK,
      thickness: RING_T,
      lineCap: LineCapStyle.Round,
    });
  }
  for (const t of [50, 60, 70, 80, 90]) {
    const th = thetaOf(t);
    const a = polar(GCX, GCY, R_MID - RING_T / 2, th);
    const b = polar(GCX, GCY, R_MID + RING_T / 2 + 2, th);
    page.drawLine({ start: a, end: b, color: WHITE, thickness: 0.9 });
  }
  drawC(
    "0",
    polar(GCX, GCY, R_MID + RING_T / 2 + 12, Math.PI).x,
    GCY - 3,
    7.5,
    MUTED,
  );
  drawC(
    "100",
    polar(GCX, GCY, R_MID + RING_T / 2 + 12, 0).x,
    GCY - 3,
    7.5,
    MUTED,
  );
  drawC("50", GCX, 676, 7.5, MUTED);
  if (assessed) {
    const th = thetaOf(idx);
    const tip = polar(GCX, GCY, R_MID - RING_T / 2 - 3, th);
    page.drawLine({
      start: { x: GCX, y: GCY },
      end: tip,
      color: NAVY,
      thickness: 2.4,
      lineCap: LineCapStyle.Round,
    });
    page.drawCircle({ x: GCX, y: GCY, size: 5, color: NAVY });
    const dot = polar(GCX, GCY, R_MID, th);
    page.drawCircle({
      x: dot.x,
      y: dot.y,
      size: 3.4,
      color: WHITE,
      borderColor: NAVY,
      borderWidth: 1.2,
    });
    drawC(String(idx), GCX, GCY - 34, 34, INK, true);
    drawL(
      "/ 100",
      GCX + tw(String(idx), 34, true) / 2 + 6,
      GCY - 26,
      11,
      MUTED,
    );
    drawCenteredWrapped(
      d.band ?? cciBand(idx).label,
      9.5,
      GCX,
      GCY - 48,
      224,
      INK,
      12,
      true,
    );
  } else {
    drawC("--", GCX, GCY - 34, 34, EMPTY_NUM, true);
    drawCenteredWrapped(
      "Not yet assessed",
      9.5,
      GCX,
      GCY - 48,
      224,
      MUTED,
      12,
      true,
    );
  }

  // Hero right - six-band maturity ladder.
  box(305, 508, 240, 192, { border: HAIR, bw: 0.5 });
  drawL("Maturity bands - Annexure-K Table 24", 313, 688, 8.5, MUTED, true);
  const ROW_H = 27;
  const lad0 = 672;
  CCI_BANDS.forEach((b, j) => {
    const rowTop = lad0 - j * ROW_H;
    const cur = b.key === curKey;
    box(313, rowTop - 21, 18, 18, {
      fill: bandColor(b.key),
      border: HAIR,
      bw: 0.5,
    });
    drawL(bandRange(b, j), 338, rowTop - 14, 8.5, INK, true);
    drawL(bandShort(b.label), 388, rowTop - 14, 8.5, INK, cur);
    if (cur) {
      box(307, rowTop - 23, 232, 23, { border: NAVY, bw: 1.4 });
      drawL(">", 300, rowTop - 14, 9, NAVY, true);
    }
  });

  // Per-CSCRF-function bar chart.
  drawL("Cyber capability by CSCRF function", M, 488, 11, INK, true);
  hline(M, W - M, 482, HAIR, 0.5);
  const CHART_TOP = 466;
  const LABEL_W = 110;
  const PLOT_X0 = M + LABEL_W;
  const PLOT_X1 = W - M - 36;
  const PLOT_W = PLOT_X1 - PLOT_X0;
  const xOf = (v: number) => PLOT_X0 + (clampN(v) / 100) * PLOT_W;
  if (assessed && byFn.length) {
    const BAR_H = 13;
    const PITCH = 22;
    const rows = byFn.slice(0, 8);
    const chartBottom = CHART_TOP - rows.length * PITCH - 4;
    vline(PLOT_X0, chartBottom, CHART_TOP, HAIR, 0.6);
    hline(PLOT_X0, PLOT_X1, chartBottom, HAIR, 0.6);
    for (const t of [0, 25, 50, 75, 100])
      drawC(String(t), xOf(t), chartBottom - 9, 7, MUTED);
    page.drawLine({
      start: { x: xOf(50), y: chartBottom },
      end: { x: xOf(50), y: CHART_TOP },
      color: NAVY,
      thickness: 0.9,
      dashArray: [3, 3],
    });
    drawC("50 cut-off", xOf(50), CHART_TOP + 5, 7, NAVY, true);
    rows.forEach((fn, i) => {
      const rowTop = CHART_TOP - i * PITCH;
      const barY = rowTop - BAR_H;
      drawR(
        truncR(fn.label, LABEL_W - 8, 8.5),
        PLOT_X0 - 8,
        barY + (BAR_H - 8.5) / 2 + 1,
        8.5,
        INK,
      );
      box(PLOT_X0, barY, PLOT_W, BAR_H, { fill: TINT });
      const w = Math.max(1, (clampN(fn.index) / 100) * PLOT_W);
      box(PLOT_X0, barY, w, BAR_H, { fill: BAR_FILL });
      const lab = String(Math.round(fn.index));
      if (w > tw(lab, 8, true) + 10)
        drawR(
          lab,
          PLOT_X0 + w - 5,
          barY + (BAR_H - 8) / 2 + 0.5,
          8,
          WHITE,
          true,
        );
      else
        drawL(lab, PLOT_X0 + w + 4, barY + (BAR_H - 8) / 2 + 0.5, 8, INK, true);
    });
  } else {
    box(M, CHART_TOP - 70, CW, 70, { fill: TINT, border: HAIR, bw: 0.5 });
    box(M, CHART_TOP - 70, 5, 70, { fill: NAVY });
    drawCenteredWrapped(
      "Not yet assessed - file the Annexure-K workbook to populate this report.",
      10,
      W / 2,
      CHART_TOP - 28,
      CW - 48,
      MUTED,
      14,
      true,
    );
  }

  // ===================== PAGE 2 - ANNEXURE-K FRAMEWORK =====================
  page = pdf.addPage([W, H]);
  pages.push(page);
  hline(M, W - M, H - 56, NAVY, 1.0);
  hline(M, W - M, H - 60, NAVY, 0.4);
  drawL(truncR(d.entityName, CW - 220, 10, true), M, H - 50, 10, NAVY, true);
  drawR("CCI Report - Annexure-K (cont.)", W - M, H - 50, 9, MUTED);
  let y = H - 84;
  box(M, y - 18, CW, 18, { fill: NAVY });
  drawL(
    "ANNEXURE-K - 23 MEASUREMENT PARAMETERS",
    M + 8,
    y - 18 + (18 - 9.5) / 2 + 1.5,
    9.5,
    WHITE,
    true,
  );
  y -= 26;
  y =
    drawWrapped(
      "Official measurement framework (Table 27). The regulator defines a target and a weightage per parameter; the 23 weightages sum to 100. Per-parameter achievement is not shown here - it lives in the signed Annexure-K workbook.",
      8,
      M,
      y,
      CW,
      MUTED,
      11,
    ) - 8;

  const cNo = M;
  const cMe = 76;
  const wMe = 300;
  const cTg = 376;
  const wTg = 52;
  const cWt = 428;
  const wWt = 117;
  const MAXWT = Math.max(...d.params.map((p) => p.weightage), 1);
  const drawHeader = (yy: number): number => {
    box(M, yy - 18, CW, 18, { fill: NAVY });
    drawL("#", cNo + 8, yy - 12.5, 8.5, WHITE, true);
    drawL("Measure / parameter", cMe + 6, yy - 12.5, 8.5, WHITE, true);
    drawR("Target", cTg + wTg - 6, yy - 12.5, 8.5, WHITE, true);
    drawL("Weightage", cWt + 6, yy - 12.5, 8.5, WHITE, true);
    return yy - 18;
  };
  let ty = drawHeader(y);
  let segTop = ty;
  const closeSeg = (bottom: number) => {
    box(M, bottom, CW, segTop - bottom, { border: NAVY, bw: 1 });
    for (const x of [cMe, cTg, cWt]) vline(x, bottom, segTop, HAIR, 0.4);
  };
  d.params.forEach((p, i) => {
    const mLines = wrap(p.measureId, 8.5, wMe - 10, false);
    const rowH = Math.max(20, mLines.length * 11 + 9);
    if (ty - rowH < M + 56) {
      closeSeg(ty);
      page = pdf.addPage([W, H]);
      pages.push(page);
      ty = drawHeader(H - 84);
      segTop = ty;
    }
    if (i % 2 === 0) box(M, ty - rowH, CW, rowH, { fill: TINT });
    const midY = ty - rowH / 2;
    const txtY = ty - 12;
    drawL(String(p.sNo), cNo + 8, txtY, 8.5, INK, true);
    mLines.forEach((ln, k) => drawL(ln, cMe + 6, ty - 11 - k * 11, 8.5, INK));
    drawR(p.target + "%", cTg + wTg - 6, txtY, 8.5, INK, true);
    const barX = cWt + 6;
    const WBAR_MAXW = 46;
    const WBAR_H = 5;
    box(barX, midY - WBAR_H / 2, WBAR_MAXW, WBAR_H, { fill: TINT });
    box(barX, midY - WBAR_H / 2, (p.weightage / MAXWT) * WBAR_MAXW, WBAR_H, {
      fill: NAVY,
    });
    drawR(p.weightage + "%", cWt + wWt - 6, txtY, 8.5, INK, true);
    hline(M, W - M, ty - rowH, HAIR, 0.4);
    ty -= rowH;
  });
  closeSeg(ty);
  y = ty - 14;
  drawWrapped(
    "Bands per Annexure-K Table 24. Pass cut-off - index > 50; a Fail also results from scoring below the cut-off in any one domain / sub-domain.",
    8,
    M,
    y,
    CW,
    MUTED,
    11,
  );

  // ===================== FOOTER (every page, drawn last) =====================
  const n = pages.length;
  pages.forEach((pg, i) => {
    page = pg;
    hline(M, W - M, 76, HAIR, 0.75);
    drawL("Generated: " + d.generatedAt, M, 64, 7.5, MUTED);
    drawL(
      "Indicative CCI for management review; the official filing is the signed Annexure-K workbook.",
      M,
      54,
      7.5,
      MUTED,
    );
    drawR("Page " + (i + 1) + " of " + n, W - M, 54, 7.5, MUTED);
  });

  return pdf.save();
}

export type BoardReportPdfInput = {
  entityName: string;
  categoryLabel: string;
  generatedAt: string;
  /** Overall CCI 0..100; null => not assessed. */
  cciIndex: number | null;
  /** Overall maturity band label, e.g. "Developing Cybersecurity Maturity". */
  cciBand: string | null;
  /** Overall CSCRF readiness %, 0..100. */
  readiness: number | null;
  /** Per-CSCRF-function readiness % for the bar chart. */
  byFunction: { label: string; readiness: number }[];
  /** The six board "attention required" items (count + RAG flag). */
  attention: { item: string; count: number; actionRequired: boolean }[];
};

/**
 * Board / IT-Committee cyber-resilience report as a one-page governance dashboard,
 * a sibling of the CCI report: a navy masthead, a KPI ribbon, a hero row pairing the
 * semicircular CCI band-gauge (maturity posture) with an "Attention Required" status
 * board (the six operational-register signals, each with a count + a RAG pill that is
 * always paired with an ASCII status so it reads in black and white), a per-CSCRF-
 * function readiness bar chart, and a bordered IT-Committee / Board sign-off matrix.
 * Every block is at a fixed y, so the page cannot overflow. pdf-lib primitives only.
 */
export async function buildBoardReportPdf(
  d: BoardReportPdfInput,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const CW = W - 2 * M; // 495
  const NAVY = rgb(0.094, 0.157, 0.298);
  const WHITE = rgb(1, 1, 1);
  const TINT = rgb(0.929, 0.941, 0.957);
  const HAIR = rgb(0.74, 0.77, 0.81);
  const BAR_FILL = rgb(0.16, 0.34, 0.56);
  const EMPTY_TRACK = rgb(0.8, 0.82, 0.86);
  const EMPTY_NUM = rgb(0.7, 0.72, 0.78);
  const RAG_RED = rgb(0.78, 0.2, 0.18);
  const RAG_GREEN = rgb(0.27, 0.55, 0.3);
  const BAND: Record<string, Color> = {
    fail: rgb(0.78, 0.2, 0.18),
    bare_minimum: rgb(0.86, 0.45, 0.16),
    developing: rgb(0.9, 0.67, 0.15),
    manageable: rgb(0.62, 0.66, 0.2),
    optimal: rgb(0.27, 0.55, 0.3),
    exceptional: rgb(0.16, 0.42, 0.34),
  };
  const bandColor = (key: string) => BAND[key] ?? BAR_FILL;

  const pages: PDFPage[] = [];
  let page!: PDFPage;

  // --- shared draw kit (mirrors buildCciReportPdf / buildDeclarationPdf) ---
  const tw = (s: string, size: number, b?: boolean) =>
    (b ? bold : font).widthOfTextAtSize(winAnsi(clean(s)), size);
  const drawL = (
    s: string,
    x: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) =>
    page.drawText(winAnsi(clean(s)), {
      x,
      y: yy,
      size,
      font: b ? bold : font,
      color: col,
    });
  const drawC = (
    s: string,
    xc: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) => drawL(s, xc - tw(s, size, b) / 2, yy, size, col, b);
  const drawR = (
    s: string,
    xr: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) => drawL(s, xr - tw(s, size, b), yy, size, col, b);
  const hline = (x1: number, x2: number, yy: number, col: Color, t = 0.5) =>
    page.drawLine({
      start: { x: x1, y: yy },
      end: { x: x2, y: yy },
      color: col,
      thickness: t,
    });
  const vline = (x: number, y1: number, y2: number, col: Color, t = 0.5) =>
    page.drawLine({
      start: { x, y: y1 },
      end: { x, y: y2 },
      color: col,
      thickness: t,
    });
  const box = (
    x: number,
    yy: number,
    w: number,
    h: number,
    o: { fill?: Color; border?: Color; bw?: number },
  ) =>
    page.drawRectangle({
      x,
      y: yy,
      width: w,
      height: h,
      color: o.fill,
      borderColor: o.border,
      borderWidth: o.bw,
    });
  const wrap = (
    s: string,
    size: number,
    maxW: number,
    b?: boolean,
  ): string[] => {
    const words = clean(s).split(/\s+/).filter(Boolean);
    const out: string[] = [];
    let line = "";
    for (const word of words) {
      if (tw(word, size, b) > maxW) {
        if (line) {
          out.push(line);
          line = "";
        }
        let frag = "";
        for (const ch of word) {
          if (tw(frag + ch, size, b) > maxW && frag) {
            out.push(frag);
            frag = ch;
          } else frag += ch;
        }
        line = frag;
        continue;
      }
      const cand = line ? line + " " + word : word;
      if (tw(cand, size, b) <= maxW || !line) line = cand;
      else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
    return out.length ? out : [""];
  };
  const drawCenteredWrapped = (
    s: string,
    size: number,
    xc: number,
    yTop: number,
    maxW: number,
    col: Color,
    leading: number,
    b?: boolean,
  ): number => {
    const ls = wrap(s, size, maxW, b);
    ls.forEach((ln, i) =>
      drawC(ln, xc, yTop - i * leading - size, size, col, b),
    );
    return yTop - ls.length * leading;
  };
  const truncR = (
    s: string,
    maxW: number,
    size: number,
    b?: boolean,
  ): string => {
    let t = clean(s);
    if (tw(t, size, b) <= maxW) return t;
    while (t.length > 1 && tw(t + "..", size, b) > maxW) t = t.slice(0, -1);
    return t + "..";
  };
  const clampN = (v: number) => Math.max(0, Math.min(100, v));
  const thetaOf = (v: number) => Math.PI * (1 - clampN(v) / 100);
  const polar = (cx: number, cy: number, r: number, th: number) => ({
    x: cx + r * Math.cos(th),
    y: cy + r * Math.sin(th),
  });
  const bandShort = (l: string) => l.replace(" Cybersecurity Maturity", "");
  const sigCaption = (
    x: number,
    yTopStrip: number,
    w: number,
    caption: string,
    stripH = 13,
  ) => {
    box(x, yTopStrip - stripH, w, stripH, { fill: TINT });
    const ls = wrap(caption, 7.5, w - 12, true).slice(0, 2);
    ls.forEach((ln, i) =>
      drawL(ln, x + 6, yTopStrip - 9.5 - i * 8, 7.5, INK, true),
    );
  };

  const assessed = d.cciIndex != null;
  const idx = clampN(d.cciIndex ?? 0);
  const bandLabel = d.cciBand ?? (assessed ? cciBand(idx).label : null);
  const byFn = d.byFunction ?? [];
  const att = (d.attention ?? []).slice(0, 6);
  const needCount = att.filter((a) => a.actionRequired).length;

  // ===================== PAGE 1 =====================
  page = pdf.addPage([W, H]);
  pages.push(page);

  // Masthead.
  box(0, H - 70, W, 70, { fill: NAVY });
  const RZONE = 200;
  const nameMax = CW - RZONE - 10;
  let nameSz = 16;
  if (tw(d.entityName, nameSz, true) > nameMax) nameSz = 14;
  if (tw(d.entityName, nameSz, true) > nameMax) nameSz = 12.5;
  drawL(
    truncR(d.entityName, nameMax, nameSz, true),
    M,
    H - 26,
    nameSz,
    WHITE,
    true,
  );
  drawL("SEBI Cyber-Resilience Report", M, H - 44, 11, WHITE, true);
  drawL(
    "For the Board / IT Committee / audit committee",
    M,
    H - 56,
    8.5,
    WHITE,
  );
  const catBudget = RZONE - tw("RE category - ", 8.5);
  drawR(
    "RE category - " + truncR(d.categoryLabel, catBudget, 8.5),
    W - M,
    H - 30,
    8.5,
    WHITE,
  );
  drawR("Generated - " + d.generatedAt, W - M, H - 42, 8.5, WHITE);

  // KPI ribbon.
  const ribbonTop = 756;
  const tH = 40;
  const gapK = 10;
  const tW = (CW - 3 * gapK) / 4;
  const kpiTile = (x: number, value: string, caption: string) => {
    box(x, ribbonTop - tH, tW, tH, { fill: TINT, border: HAIR, bw: 0.6 });
    let vs = 15;
    while (tw(value, vs, true) > tW - 12 && vs > 8) vs -= 0.5;
    drawC(value, x + tW / 2, ribbonTop - 19, vs, NAVY, true);
    drawC(
      caption.toUpperCase(),
      x + tW / 2,
      ribbonTop - tH + 8,
      7,
      MUTED,
      true,
    );
  };
  const tiles: [string, string][] = [
    [assessed ? String(idx) : "-", "CCI Index"],
    [
      assessed && bandLabel ? bandShort(bandLabel) : "Not assessed",
      "Maturity Band",
    ],
    [
      d.readiness != null ? Math.round(d.readiness) + "%" : "-",
      "CSCRF Readiness",
    ],
    [needCount + " of 6", "Need Attention"],
  ];
  tiles.forEach((t, i) => kpiTile(M + i * (tW + gapK), t[0], t[1]));

  // Hero left — semicircular CCI band gauge.
  box(50, 508, 240, 192, { fill: TINT, border: HAIR, bw: 0.5 });
  drawC("Cyber Capability Index", 170, 688, 8.5, MUTED, true);
  const GCX = 170;
  const GCY = 582;
  const R_MID = 78;
  const RING_T = 24;
  const N = 72;
  for (let i = 0; i < N; i++) {
    const p0 = polar(GCX, GCY, R_MID, thetaOf((i / N) * 100));
    const p1 = polar(GCX, GCY, R_MID, thetaOf(((i + 1) / N) * 100));
    const vm = ((i + 0.5) / N) * 100;
    page.drawLine({
      start: p0,
      end: p1,
      color: assessed ? bandColor(cciBand(vm).key) : EMPTY_TRACK,
      thickness: RING_T,
      lineCap: LineCapStyle.Round,
    });
  }
  for (const t of [50, 60, 70, 80, 90]) {
    const th = thetaOf(t);
    const a = polar(GCX, GCY, R_MID - RING_T / 2, th);
    const b = polar(GCX, GCY, R_MID + RING_T / 2 + 2, th);
    page.drawLine({ start: a, end: b, color: WHITE, thickness: 0.9 });
  }
  drawC(
    "0",
    polar(GCX, GCY, R_MID + RING_T / 2 + 12, Math.PI).x,
    GCY - 3,
    7.5,
    MUTED,
  );
  drawC(
    "100",
    polar(GCX, GCY, R_MID + RING_T / 2 + 12, 0).x,
    GCY - 3,
    7.5,
    MUTED,
  );
  drawC("50", GCX, 676, 7.5, MUTED);
  if (assessed && bandLabel) {
    const th = thetaOf(idx);
    const tip = polar(GCX, GCY, R_MID - RING_T / 2 - 3, th);
    page.drawLine({
      start: { x: GCX, y: GCY },
      end: tip,
      color: NAVY,
      thickness: 2.4,
      lineCap: LineCapStyle.Round,
    });
    page.drawCircle({ x: GCX, y: GCY, size: 5, color: NAVY });
    const dot = polar(GCX, GCY, R_MID, th);
    page.drawCircle({
      x: dot.x,
      y: dot.y,
      size: 3.4,
      color: WHITE,
      borderColor: NAVY,
      borderWidth: 1.2,
    });
    drawC(String(idx), GCX, GCY - 34, 34, INK, true);
    drawL(
      "/ 100",
      GCX + tw(String(idx), 34, true) / 2 + 6,
      GCY - 26,
      11,
      MUTED,
    );
    drawCenteredWrapped(bandLabel, 9.5, GCX, GCY - 48, 224, INK, 12, true);
  } else {
    drawC("--", GCX, GCY - 34, 34, EMPTY_NUM, true);
    drawCenteredWrapped(
      "Not yet assessed",
      9.5,
      GCX,
      GCY - 48,
      224,
      MUTED,
      12,
      true,
    );
  }

  // Hero right — "Attention Required" status board.
  box(305, 508, 240, 192, { border: HAIR, bw: 0.5 });
  box(305, 682, 240, 18, { fill: NAVY });
  drawL("ATTENTION REQUIRED", 313, 686.5, 9, WHITE, true);
  drawR(needCount + " of 6", 537, 686.5, 8, WHITE, true);
  const ROW_H = 29;
  att.forEach((a, j) => {
    const rowBottom = 682 - (j + 1) * ROW_H;
    const cy = rowBottom + ROW_H / 2;
    if (j % 2 === 0) box(305, rowBottom, 240, ROW_H, { fill: TINT });
    drawL(truncR(a.item, 158, 7.5), 313, cy - 3, 7.5, INK);
    drawR(String(a.count), 471, cy - 3, 11, INK, true);
    const PILL_W = 62;
    const PILL_X = 475;
    const PILL_Y = cy - 7.5;
    box(PILL_X, PILL_Y, PILL_W, 15, {
      fill: a.actionRequired ? RAG_RED : RAG_GREEN,
    });
    drawC(
      a.actionRequired ? "Action required" : "On track",
      PILL_X + PILL_W / 2,
      PILL_Y + 5,
      7,
      WHITE,
      true,
    );
    if (j < att.length - 1) hline(305, 545, rowBottom, HAIR, 0.4);
  });

  // Per-CSCRF-function readiness bar chart.
  drawL("CSCRF readiness by function", M, 488, 11, INK, true);
  hline(M, W - M, 482, HAIR, 0.5);
  const CHART_TOP = 466;
  const LABEL_W = 110;
  const PLOT_X0 = M + LABEL_W;
  const PLOT_X1 = W - M - 36;
  const PLOT_W = PLOT_X1 - PLOT_X0;
  const xOf = (v: number) => PLOT_X0 + (clampN(v) / 100) * PLOT_W;
  if (assessed && byFn.length) {
    const BAR_H = 13;
    // Tighter pitch than the CCI report: SEBI CSCRF has 7 functions (GV/ID/PR/DE/
    // RS/RC/EV) and the sign-off matrix sits directly below this chart on the same
    // page, so 7 rows at pitch 19 keep the axis labels clear of the sign-off rule.
    const PITCH = 19;
    const rows = byFn.slice(0, 7);
    const chartBottom = CHART_TOP - rows.length * PITCH - 4;
    vline(PLOT_X0, chartBottom, CHART_TOP, HAIR, 0.6);
    hline(PLOT_X0, PLOT_X1, chartBottom, HAIR, 0.6);
    for (const t of [0, 25, 50, 75, 100])
      drawC(String(t), xOf(t), chartBottom - 9, 7, MUTED);
    page.drawLine({
      start: { x: xOf(50), y: chartBottom },
      end: { x: xOf(50), y: CHART_TOP },
      color: NAVY,
      thickness: 0.9,
      dashArray: [3, 3],
    });
    drawC("50 readiness", xOf(50), CHART_TOP + 5, 7, NAVY, true);
    rows.forEach((fn, i) => {
      const rowTop = CHART_TOP - i * PITCH;
      const barY = rowTop - BAR_H;
      drawR(
        truncR(fn.label, LABEL_W - 8, 8.5),
        PLOT_X0 - 8,
        barY + (BAR_H - 8.5) / 2 + 1,
        8.5,
        INK,
      );
      box(PLOT_X0, barY, PLOT_W, BAR_H, { fill: TINT });
      const w = Math.max(1, (clampN(fn.readiness) / 100) * PLOT_W);
      box(PLOT_X0, barY, w, BAR_H, { fill: BAR_FILL });
      const lab = String(Math.round(fn.readiness));
      if (w > tw(lab, 8, true) + 10)
        drawR(
          lab,
          PLOT_X0 + w - 5,
          barY + (BAR_H - 8) / 2 + 0.5,
          8,
          WHITE,
          true,
        );
      else
        drawL(lab, PLOT_X0 + w + 4, barY + (BAR_H - 8) / 2 + 0.5, 8, INK, true);
    });
  } else {
    box(M, CHART_TOP - 70, CW, 70, { fill: TINT, border: HAIR, bw: 0.5 });
    box(M, CHART_TOP - 70, 5, 70, { fill: NAVY });
    drawCenteredWrapped(
      "Not yet assessed - complete the CSCRF readiness assessment to populate this chart.",
      10,
      W / 2,
      CHART_TOP - 28,
      CW - 48,
      MUTED,
      14,
      true,
    );
  }

  // Sign-off matrix (declaration style).
  drawL("Sign-off", M, 300, 11, INK, true);
  hline(M, W - M, 294, HAIR, 0.5);
  const mTop = 288;
  const matH = 92;
  const mBot = mTop - matH;
  const midX = M + CW / 2;
  box(M, mBot, CW, matH, { border: NAVY, bw: 1 });
  vline(midX, mBot, mTop, HAIR, 0.75);
  sigCaption(M, mTop, CW / 2, "Reviewed by the IT Committee for REs", 22);
  sigCaption(
    midX,
    mTop,
    CW / 2,
    "Placed before the Board / Partners / Proprietor",
    22,
  );
  const signoffFields = (x0: number) => {
    hline(x0, x0 + 231, 244, HAIR, 0.6);
    drawL("Signature", x0, 234, 7, MUTED);
    hline(x0, x0 + 150, 214, HAIR, 0.6);
    drawL("Name", x0, 204, 7, MUTED);
    hline(x0 + 160, x0 + 231, 214, HAIR, 0.6);
    drawL("Date", x0 + 160, 204, 7, MUTED);
  };
  signoffFields(58);
  signoffFields(305.5);

  // Footer (every page, drawn last).
  const n = pages.length;
  pages.forEach((pg, i) => {
    page = pg;
    hline(M, W - M, 76, HAIR, 0.75);
    drawL("Generated: " + d.generatedAt, M, 64, 7.5, MUTED);
    drawL(
      "Awareness and readiness tooling; not legal advice.",
      M,
      54,
      7.5,
      MUTED,
    );
    drawR("Page " + (i + 1) + " of " + n, W - M, 54, 7.5, MUTED);
  });

  return pdf.save();
}

export type DeclarationPdfInput = {
  kind: "vapt" | "cyber_audit";
  entityName: string;
  categoryLabel: string;
  auditorName: string | null;
  periodOfAudit: string | null;
  reportSubmittedAt: string | null;
  itCommitteeApprovedAt: string | null;
  generatedAt: string;
};

/**
 * MD/CEO compliance declaration document (Annexure-A for VAPT, Annexure-B for
 * cyber audit) pre-filled from the engagement + RE profile, ready for the MD/CEO
 * (or Board member / Partner / Proprietor) to sign. References the IT-Committee
 * MoM and the auditor's report as annexures.
 *
 * Corporate company-secretarial layout: a centered masthead with the classic
 * thick-over-thin letterhead rule, a centered document title, a bordered
 * "particulars" table, navy section bars, a tinted declaration callout with a
 * navy accent bar, a bordered sign-off matrix, numbered annexures and a per-page
 * footer. pdf-lib primitives only; every string is ASCII (via clean) and wrapped
 * by measurement so no value ever overflows its column, and the structure is
 * carried by drawn rules/boxes/bold so it survives a black-and-white print.
 */
export async function buildDeclarationPdf(
  d: DeclarationPdfInput,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const CW = W - 2 * M; // content width (495)
  const cx = W / 2;
  const NAVY = rgb(0.094, 0.157, 0.298);
  const WHITE = rgb(1, 1, 1);
  const TINT = rgb(0.929, 0.941, 0.957);
  const HAIR = rgb(0.74, 0.77, 0.81);

  const isVapt = d.kind === "vapt";
  const annexLabel = isVapt
    ? "Annexure-A - VAPT - SEBI CSCRF"
    : "Annexure-B - Cyber Audit - SEBI CSCRF";
  const reportName = isVapt ? "VAPT report" : "cyber-audit report";

  const pages: PDFPage[] = [];
  let page!: PDFPage; // assigned by the first newPage() before any draw
  let y = 0;

  // --- draw helpers (all read the outer mutable `page`, never capture it, so
  // they keep targeting the current page after a page break) ---
  const tw = (s: string, size: number, b?: boolean) =>
    (b ? bold : font).widthOfTextAtSize(winAnsi(clean(s)), size);
  const drawL = (
    s: string,
    x: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) =>
    page.drawText(winAnsi(clean(s)), {
      x,
      y: yy,
      size,
      font: b ? bold : font,
      color: col,
    });
  const drawC = (
    s: string,
    xc: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) => drawL(s, xc - tw(s, size, b) / 2, yy, size, col, b);
  const drawR = (
    s: string,
    xr: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) => drawL(s, xr - tw(s, size, b), yy, size, col, b);
  const hline = (x1: number, x2: number, yy: number, col: Color, t = 0.5) =>
    page.drawLine({
      start: { x: x1, y: yy },
      end: { x: x2, y: yy },
      color: col,
      thickness: t,
    });
  const vline = (x: number, y1: number, y2: number, col: Color, t = 0.5) =>
    page.drawLine({
      start: { x, y: y1 },
      end: { x, y: y2 },
      color: col,
      thickness: t,
    });
  const box = (
    x: number,
    yy: number,
    w: number,
    h: number,
    o: { fill?: Color; border?: Color; bw?: number },
  ) =>
    page.drawRectangle({
      x,
      y: yy,
      width: w,
      height: h,
      color: o.fill,
      borderColor: o.border,
      borderWidth: o.bw,
    });

  // Greedy measured word-wrap (pdf-lib drawText has no maxWidth). A single token
  // wider than maxW is force-broken char-by-char so nothing ever spills a column.
  const wrap = (
    s: string,
    size: number,
    maxW: number,
    b?: boolean,
  ): string[] => {
    const words = clean(s).split(/\s+/).filter(Boolean);
    const out: string[] = [];
    let line = "";
    for (const word of words) {
      if (tw(word, size, b) > maxW) {
        if (line) {
          out.push(line);
          line = "";
        }
        let frag = "";
        for (const ch of word) {
          if (tw(frag + ch, size, b) > maxW && frag) {
            out.push(frag);
            frag = ch;
          } else frag += ch;
        }
        line = frag;
        continue;
      }
      const cand = line ? line + " " + word : word;
      if (tw(cand, size, b) <= maxW || !line) line = cand;
      else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
    return out.length ? out : [""];
  };
  // yTop is the TOP edge of the text block; returns the y below the last line.
  const drawWrapped = (
    s: string,
    size: number,
    x: number,
    yTop: number,
    maxW: number,
    col: Color,
    leading: number,
    b?: boolean,
  ): number => {
    const ls = wrap(s, size, maxW, b);
    ls.forEach((ln, i) =>
      drawL(ln, x, yTop - i * leading - size, size, col, b),
    );
    return yTop - ls.length * leading;
  };

  const newPage = (cont: boolean) => {
    page = pdf.addPage([W, H]);
    pages.push(page);
    y = H - M;
    if (cont) {
      hline(M, W - M, y - 6, NAVY, 1.2);
      drawL("MD / CEO Compliance Declaration (cont.)", M, y - 2, 9, INK, true);
      y -= 22;
    }
  };
  // Page-break guard reserving a 40pt footer band; re-bases the mutable `y`.
  const ensure = (h: number) => {
    if (y - h < M + 40) newPage(true);
  };
  // One restrained, B/W-robust navy bar per section; mutates + returns `y`.
  const sectionBar = (title: string): number => {
    const h = 18;
    ensure(h + 8);
    box(M, y - h, CW, h, { fill: NAVY });
    drawL(
      title.toUpperCase(),
      M + 8,
      y - h + (h - 9.5) / 2 + 1.5,
      9.5,
      WHITE,
      true,
    );
    y -= h;
    return y;
  };
  // Draw a value, or a hairline fill-in line when blank (space left for ink).
  const ruledOrValue = (
    value: string | null,
    x: number,
    yTop: number,
    w: number,
    size: number,
    leading: number,
  ): number => {
    // Decide blank-vs-value on the CLEANED string so a value that collapses to
    // nothing (e.g. a name in a non-Latin script) draws a visible fill-in line
    // rather than an ambiguous blank that reads as "intentionally omitted".
    const shown = clean(value ?? "").trim();
    if (shown) return drawWrapped(shown, size, x, yTop, w, INK, leading, false);
    hline(x, x + w, yTop - 12, HAIR, 0.6);
    return yTop - leading;
  };
  // A sign-off matrix cell: a tinted caption strip over a blank body for ink.
  const sigCaption = (
    x: number,
    yTopStrip: number,
    w: number,
    caption: string,
    stripH = 13,
  ) => {
    box(x, yTopStrip - stripH, w, stripH, { fill: TINT });
    const ls = wrap(caption, 7.5, w - 12, true).slice(0, 2);
    ls.forEach((ln, i) =>
      drawL(ln, x + 6, yTopStrip - 9.5 - i * 8, 7.5, INK, true),
    );
  };

  // ===== 1) MASTHEAD =====
  newPage(false);
  let orgSize = 16;
  if (tw(d.entityName, orgSize, true) > CW) orgSize = 14;
  if (tw(d.entityName, orgSize, true) > CW) orgSize = 12.5;
  const orgLines =
    tw(d.entityName, orgSize, true) > CW
      ? wrap(d.entityName, orgSize, CW, true)
      : [d.entityName];
  let oy = H - 56;
  for (const ln of orgLines) {
    drawC(ln, cx, oy, orgSize, NAVY, true);
    oy -= orgSize + 4;
  }
  const ruleY = oy - 2;
  hline(M, W - M, ruleY, NAVY, 1.0);
  hline(M, W - M, ruleY - 4, NAVY, 0.4);
  y = ruleY - 24;

  // ===== 2) TITLE BLOCK =====
  drawC("MD / CEO Compliance Declaration", cx, y, 17, NAVY, true);
  y -= 18;
  drawC(annexLabel, cx, y, 9.5, MUTED, false);
  y -= 14;
  hline(M, W - M, y, HAIR, 0.5);
  y -= 18;

  // ===== 3) PARTICULARS TABLE =====
  const labelW = 200;
  const valX = M + labelW;
  const valueW = CW - labelW;
  sectionBar("Particulars of Audit");
  const rows: [string, string | null][] = [
    ["Name of the organisation", d.entityName],
    ["RE category (as per CSCRF)", d.categoryLabel],
    ["Period of audit", d.periodOfAudit],
    ["Name of the auditing organisation (CERT-In empanelled)", d.auditorName],
    [reportName + " submitted on", d.reportSubmittedAt],
    [
      "Date presented to / approved by 'IT Committee for REs'",
      d.itCommitteeApprovedAt,
    ],
  ];
  // Pre-measure every row so the table is drawn as one atomic block: its outer
  // border + column divider are computed from a single tableTop/tableBottom on
  // ONE page (a mid-loop page break would otherwise span them across two pages).
  const rowHeights = rows.map(([label, value]) => {
    const lLines = wrap(label, 9, labelW - 16, true).length;
    const shown = clean(value ?? "").trim();
    const vLines = shown ? wrap(shown, 9.5, valueW - 16, false).length : 1;
    return Math.max(24, Math.max(lLines, vLines) * 13 + 11);
  });
  ensure(rowHeights.reduce((a, b) => a + b, 0)); // keep the whole table together
  const tableTop = y;
  rows.forEach(([label, value], i) => {
    const rowH = rowHeights[i];
    box(M, y - rowH, labelW, rowH, { fill: TINT });
    drawWrapped(label, 9, M + 8, y - 8, labelW - 16, INK, 13, true);
    ruledOrValue(value, valX + 8, y - 8, valueW - 16, 9.5, 13);
    hline(M, W - M, y - rowH, HAIR, 0.5);
    y -= rowH;
  });
  const tableBottom = y;
  vline(valX, tableBottom, tableTop, HAIR, 0.5);
  box(M, tableBottom, CW, tableTop - tableBottom, { border: NAVY, bw: 1 });
  y = tableBottom - 16;

  // ===== 4) DECLARATION CALLOUT =====
  sectionBar("Declaration");
  const clause =
    "I / We hereby confirm that the information provided in the " +
    reportName +
    " is verified by me / us and I / we shall take the responsibility and ownership of this " +
    reportName +
    " and the compliance status presented herein.";
  const innerW = CW - 22 - 10; // 463
  const dl = wrap(clause, 10.5, innerW, false);
  const boxH = 14 + dl.length * 15 + 14;
  ensure(boxH + 6);
  box(M, y - boxH, CW, boxH, { fill: TINT });
  box(M, y - boxH, 5, boxH, { fill: NAVY }); // 5pt accent bar
  drawWrapped(clause, 10.5, M + 22, y - 14, innerW, INK, 15, false);
  y = y - boxH - 16;

  // ===== 5) SIGN-OFF MATRIX =====
  sectionBar("Sign-off");
  const matH = 94;
  ensure(matH + 6);
  const mTop = y;
  const mBot = y - matH;
  const midX = M + CW / 2;
  const midRowY = y - 46;
  const dx2 = M + CW * 0.75;
  box(M, mBot, CW, matH, { border: NAVY, bw: 1 });
  hline(M, W - M, midRowY, HAIR, 0.75);
  vline(midX, mBot, mTop, HAIR, 0.75);
  vline(dx2, mBot, midRowY, HAIR, 0.75);
  sigCaption(M, mTop, CW / 2, "Signature");
  sigCaption(midX, mTop, CW / 2, "Name of the signatory");
  sigCaption(
    M,
    midRowY,
    CW / 2,
    "Designation (MD / CEO / Board member / Partner / Proprietor)",
    22,
  );
  sigCaption(midX, midRowY, dx2 - midX, "Company stamp");
  sigCaption(dx2, midRowY, W - M - dx2, "Date");
  y = mBot - 16;

  // ===== 6) ANNEXURES =====
  sectionBar("Annexures");
  y -= 6;
  const item1 =
    "Minutes of the Meeting (MoM) of the 'IT Committee for REs'" +
    (d.itCommitteeApprovedAt ? " dated " + d.itCommitteeApprovedAt : "") +
    " in which the " +
    reportName +
    " was approved.";
  const item2 = "The " + reportName + " as submitted by the auditor.";
  const annex: [string, string][] = [
    ["1", item1],
    ["2", item2],
  ];
  for (const [num, txt] of annex) {
    const ls = wrap(txt, 9.5, 475, false);
    ensure(ls.length * 14 + 10);
    box(M, y - 13, 13, 13, { fill: NAVY });
    drawC(num, M + 6.5, y - 11, 8.5, WHITE, true);
    y = drawWrapped(txt, 9.5, M + 20, y, 475, INK, 14, false) - 8;
  }

  // ===== 7) FOOTER (every page, drawn last so N is known) =====
  const n = pages.length;
  pages.forEach((pg, i) => {
    page = pg;
    hline(M, W - M, 76, HAIR, 0.75);
    drawL("Generated: " + d.generatedAt, M, 64, 7.5, MUTED, false);
    drawL(
      "Pre-filled template for signature; not a substitute for legal review.",
      M,
      54,
      7.5,
      MUTED,
      false,
    );
    drawR("Page " + (i + 1) + " of " + n, W - M, 54, 7.5, MUTED, false);
  });

  return pdf.save();
}
