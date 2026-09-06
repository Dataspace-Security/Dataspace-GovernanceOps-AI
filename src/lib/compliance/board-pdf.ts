import { PDFDocument, StandardFonts, rgb, LineCapStyle } from "pdf-lib";
import type { PDFPage, PDFFont } from "pdf-lib";
import { winAnsi } from "@/lib/pdf/winansi";
import {
  PDF_INK as INK,
  PDF_MUTED as MUTED,
  PDF_NAVY as NAVY,
  PDF_OK as OK,
  PDF_WARN as WARN,
  PDF_BAD as BAD,
  toneColor as tone,
} from "@/lib/pdf/layout";
import type { BoardSummary } from "./board";

// ── House palette ────────────────────────────────────────────────────
// Status + base colours come from src/lib/pdf/layout; tints below are bespoke.
type Color = ReturnType<typeof rgb>;
const NAVY_LT = rgb(0.16, 0.24, 0.4);
const GOLD = rgb(0.72, 0.58, 0.27);
const BLUE = rgb(0.16, 0.34, 0.56);
const HAIR = rgb(0.8, 0.83, 0.87);
const TINT = rgb(0.957, 0.965, 0.976);
const TRACK = rgb(0.89, 0.91, 0.94);
const WHITE = rgb(1, 1, 1);
const SUBTLE = rgb(0.74, 0.79, 0.88);
const NA = rgb(0.7, 0.73, 0.78);

const RATING_COLOR: Record<string, Color> = { high: BAD, med: WARN, low: OK };

function clean(s: string): string {
  return (s ?? "")
    .replace(/₹/g, "Rs ")
    .replace(/[–—]/g, "-")
    .replace(/[•]/g, "-")
    .replace(/✓/g, "v")
    .replace(/…/g, "...")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/§/g, "Sec.")
    .replace(/[^\x00-\xFF]/g, "");
}

/**
 * Executive Board Report PDF — a graphical, board-ready DPDP programme deck:
 * readiness gauge, KPI ribbon, readiness trend, framework scorecards, a control
 * status-mix donut, a top-risk table and a compliance-journey stepper. Pure
 * builder over a resolved BoardSummary, so it renders standalone (testable).
 */
export async function buildBoardPdf(
  b: BoardSummary,
  opts: { generatedAt?: string } = {},
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595;
  const H = 842;
  const M = 46;
  const CW = W - 2 * M;
  const generatedAt = opts.generatedAt ?? new Date().toISOString().slice(0, 10);

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;

  const tw = (s: string, size: number, f: PDFFont = font) =>
    f.widthOfTextAtSize(winAnsi(clean(s)), size);
  const draw = (
    s: string,
    x: number,
    yy: number,
    size: number,
    col: Color,
    b2 = false,
  ) =>
    page.drawText(winAnsi(clean(s)), {
      x,
      y: yy,
      size,
      font: b2 ? bold : font,
      color: col,
    });
  const drawR = (
    s: string,
    xr: number,
    yy: number,
    size: number,
    col: Color,
    b2 = false,
  ) => draw(s, xr - tw(s, size, b2 ? bold : font), yy, size, col, b2);
  const drawC = (
    s: string,
    xc: number,
    yy: number,
    size: number,
    col: Color,
    b2 = false,
  ) => draw(s, xc - tw(s, size, b2 ? bold : font) / 2, yy, size, col, b2);
  const hline = (x1: number, x2: number, yy: number, col: Color, t = 0.6) =>
    page.drawLine({
      start: { x: x1, y: yy },
      end: { x: x2, y: yy },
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
  const wrap = (s: string, size: number, maxW: number): string[] => {
    const words = winAnsi(clean(s)).split(/\s+/).filter(Boolean);
    const out: string[] = [];
    let line = "";
    for (const w of words) {
      const cand = line ? line + " " + w : w;
      if (font.widthOfTextAtSize(winAnsi(cand), size) <= maxW || !line)
        line = cand;
      else {
        out.push(line);
        line = w;
      }
    }
    if (line) out.push(line);
    return out.length ? out : [""];
  };
  // Round-capped arc, angles in degrees, math convention (0 = east, ccw).
  const arc = (
    cx: number,
    cy: number,
    r: number,
    a0: number,
    a1: number,
    col: Color,
    thickness: number,
  ) => {
    const segs = Math.max(2, Math.round((Math.abs(a1 - a0) / 360) * 64));
    for (let i = 0; i < segs; i++) {
      const t0 = ((a0 + ((a1 - a0) * i) / segs) * Math.PI) / 180;
      const t1 = ((a0 + ((a1 - a0) * (i + 1)) / segs) * Math.PI) / 180;
      page.drawLine({
        start: { x: cx + r * Math.cos(t0), y: cy + r * Math.sin(t0) },
        end: { x: cx + r * Math.cos(t1), y: cy + r * Math.sin(t1) },
        thickness,
        color: col,
        lineCap: LineCapStyle.Round,
      });
    }
  };

  const contHeader = () => {
    draw("Executive Board Report (continued)", M, y - 2, 9, MUTED);
    hline(M, W - M, y - 8, HAIR, 0.6);
    y -= 24;
  };
  const newPage = (cont: boolean) => {
    page = pdf.addPage([W, H]);
    pages.push(page);
    y = H - M;
    if (cont) contHeader();
  };
  const ensure = (h: number) => {
    if (y - h < M + 34) newPage(true);
  };
  // `need` reserves header + first content block so a heading never orphans at
  // the foot of a page.
  const section = (title: string, need = 44) => {
    ensure(need);
    y -= 14;
    box(M, y - 18, CW, 18, { fill: NAVY });
    box(M, y - 18, 3, 18, { fill: GOLD });
    draw(title.toUpperCase(), M + 12, y - 18 + 5.5, 9.5, WHITE, true);
    y -= 18 + 12;
  };

  // ── Masthead ──
  newPage(false);
  const band = 96;
  box(0, H - band, W, band, { fill: NAVY });
  box(0, H - band, W, 4, { fill: GOLD });
  draw("DATASPACE GOVERNANCEOPS AI", M, H - 34, 8.5, SUBTLE, true);
  draw("Executive Board Report", M, H - 62, 23, WHITE, true);
  draw(
    `${b.company}  ·  DPDP Data Protection Programme`,
    M,
    H - 80,
    11,
    SUBTLE,
  );
  const pill = "CONFIDENTIAL";
  const pw = tw(pill, 8, bold) + 18;
  box(W - M - pw, H - 50, pw, 17, { fill: NAVY_LT });
  draw(pill, W - M - pw + 9, H - 50 + 5, 8, SUBTLE, true);
  y = H - band - 20;
  draw(`Prepared ${generatedAt}  ·  Board & Audit Committee`, M, y, 9, MUTED);
  y -= 10;
  hline(M, W - M, y, HAIR, 0.8);
  y -= 16;

  // ── Hero: readiness gauge + KPI tiles ──
  const heroTop = y;
  const gcx = M + 74;
  const gcy = heroTop - 76;
  const R = 56;
  const T = 14;
  // gauge track + value
  arc(gcx, gcy, R, 0, 360, TRACK, T);
  const pct = Math.max(0, Math.min(100, b.readiness));
  if (pct > 0) arc(gcx, gcy, R, 90, 90 - (360 * pct) / 100, tone(pct), T);
  drawC(`${b.readiness}%`, gcx, gcy - 4, 30, NAVY, true);
  drawC("READINESS", gcx, gcy + 16, 7.5, MUTED, true);
  drawC(b.maturityLabel, gcx, heroTop - 152, 9, INK, true);

  // KPI tiles (2x2)
  const kx0 = M + 168;
  const kGap = 13;
  const kw = (W - M - kx0 - kGap) / 2;
  const kh = 62;
  const kTilesTop = heroTop - 6;
  const openGaps = b.statusMix.notImplemented + b.statusMix.partial;
  const tiles: { label: string; value: string; col: Color }[] = [
    {
      label: "Open-gap controls",
      value: String(openGaps),
      col: openGaps > 0 ? BAD : OK,
    },
    { label: "Implemented", value: String(b.statusMix.implemented), col: OK },
    {
      label: "Regulatory exposure",
      value: `${b.regulatory.impactedControls} ctrl`,
      col: b.regulatory.impactedControls > 0 ? WARN : OK,
    },
    {
      label: "New reg. updates",
      value: String(b.regulatory.newSinceLastAssessment),
      col: b.regulatory.newSinceLastAssessment > 0 ? WARN : MUTED,
    },
  ];
  tiles.forEach((t, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const tx = kx0 + col * (kw + kGap);
    const ty = kTilesTop - row * (kh + 12);
    box(tx, ty - kh, kw, kh, { fill: TINT, border: HAIR, bw: 0.8 });
    box(tx, ty - kh, 3, kh, { fill: t.col });
    draw(t.label.toUpperCase(), tx + 12, ty - 18, 7, MUTED, true);
    draw(t.value, tx + 12, ty - 46, 22, t.col, true);
  });
  y = heroTop - 168;

  // ── Readiness trend ──
  section("Readiness trend", 160);
  {
    const chartH = 118;
    ensure(chartH + 4);
    const bx = M;
    const bw = CW;
    const top = y;
    const pad = 30;
    const plotX = bx + pad;
    const plotW = bw - pad - 14;
    const plotBottom = top - chartH + 22;
    const plotH = chartH - 30;
    box(bx, top - chartH, bw, chartH, {
      fill: rgb(0.985, 0.99, 0.995),
      border: HAIR,
      bw: 0.8,
    });
    // gridlines + y labels (0/50/100)
    for (const g of [0, 50, 100]) {
      const gy = plotBottom + (plotH * g) / 100;
      hline(
        plotX,
        plotX + plotW,
        gy,
        g === 0 ? HAIR : rgb(0.92, 0.94, 0.96),
        0.5,
      );
      drawR(String(g), plotX - 6, gy - 3, 7, MUTED);
    }
    const pts = b.trend;
    if (pts.length === 0) {
      drawC(
        "No trend data yet.",
        bx + bw / 2,
        plotBottom + plotH / 2,
        9,
        MUTED,
      );
    } else {
      const xAt = (i: number) =>
        pts.length === 1
          ? plotX + plotW / 2
          : plotX + (plotW * i) / (pts.length - 1);
      const yAt = (v: number) =>
        plotBottom + (plotH * Math.max(0, Math.min(100, v))) / 100;
      // area fill (light) via thin vertical strips under the line
      for (let i = 0; i < pts.length - 1; i++) {
        const x0 = xAt(i);
        const x1 = xAt(i + 1);
        const y0 = yAt(pts[i].value);
        const y1 = yAt(pts[i + 1].value);
        const strips = Math.max(1, Math.round((x1 - x0) / 3));
        for (let s = 0; s < strips; s++) {
          const sx = x0 + ((x1 - x0) * s) / strips;
          const sy = y0 + ((y1 - y0) * s) / strips;
          box(sx, plotBottom, (x1 - x0) / strips + 0.6, sy - plotBottom, {
            fill: rgb(0.9, 0.94, 0.99),
          });
        }
      }
      // line
      for (let i = 0; i < pts.length - 1; i++) {
        page.drawLine({
          start: { x: xAt(i), y: yAt(pts[i].value) },
          end: { x: xAt(i + 1), y: yAt(pts[i + 1].value) },
          thickness: 2,
          color: BLUE,
          lineCap: LineCapStyle.Round,
        });
      }
      // dots + endpoint label
      pts.forEach((p, i) => {
        page.drawCircle({ x: xAt(i), y: yAt(p.value), size: 2.6, color: BLUE });
      });
      const last = pts[pts.length - 1];
      drawC(
        `${last.value}%`,
        xAt(pts.length - 1),
        yAt(last.value) + 8,
        8,
        NAVY,
        true,
      );
      // x labels: first + last date
      draw(pts[0].date, plotX, plotBottom - 12, 7, MUTED);
      drawR(last.date, plotX + plotW, plotBottom - 12, 7, MUTED);
    }
    y = top - chartH - 4;
  }

  // ── Framework scorecards ──
  section("Framework scorecards");
  if (b.frameworks.length === 0) {
    ensure(16);
    draw("No framework scores yet.", M + 2, y - 10, 9, MUTED);
    y -= 16;
  }
  for (const f of b.frameworks) {
    ensure(26);
    draw(f.name, M + 2, y - 10, 10, INK, true);
    drawR(`${f.score}%`, W - M - 2, y - 10, 10, NAVY, true);
    const byy = y - 22;
    box(M + 2, byy, CW - 4, 6, { fill: TRACK });
    box(
      M + 2,
      byy,
      Math.max(2, ((CW - 4) * Math.max(0, Math.min(100, f.score))) / 100),
      6,
      {
        fill: tone(f.score),
      },
    );
    y -= 28;
  }

  // ── Control posture (donut + legend) ──
  section("Control posture", 178);
  {
    const total =
      b.statusMix.implemented +
      b.statusMix.partial +
      b.statusMix.notImplemented +
      b.statusMix.na;
    const dH = 132;
    ensure(dH);
    const top = y;
    const dcx = M + 70;
    const dcy = top - 66;
    const dR = 52;
    const dT = 18;
    arc(dcx, dcy, dR, 0, 360, TRACK, dT);
    const segs: { label: string; n: number; col: Color }[] = [
      { label: "Implemented", n: b.statusMix.implemented, col: OK },
      { label: "Partial", n: b.statusMix.partial, col: WARN },
      { label: "Not implemented", n: b.statusMix.notImplemented, col: BAD },
      { label: "Not applicable", n: b.statusMix.na, col: NA },
    ];
    if (total > 0) {
      let a = 90;
      for (const s of segs) {
        if (s.n <= 0) continue;
        const sweep = (360 * s.n) / total;
        arc(dcx, dcy, dR, a, a - sweep, s.col, dT);
        a -= sweep;
      }
    }
    drawC(String(total), dcx, dcy + 1, 22, NAVY, true);
    drawC("CONTROLS", dcx, dcy - 13, 7, MUTED, true);
    // legend
    let ly = top - 22;
    const lx = M + 168;
    for (const s of segs) {
      box(lx, ly - 9, 10, 10, { fill: s.col });
      draw(s.label, lx + 17, ly - 8, 9.5, INK);
      const share = total > 0 ? Math.round((100 * s.n) / total) : 0;
      drawR(`${s.n}  ·  ${share}%`, W - M - 2, ly - 8, 9.5, MUTED, true);
      ly -= 26;
    }
    y = top - dH;
  }

  // ── Top risks (table) ──
  section("Top risks");
  if (b.topRisks.length === 0) {
    ensure(16);
    draw(
      "No open risks. Programme controls are implemented.",
      M + 2,
      y - 10,
      9,
      MUTED,
    );
    y -= 16;
  } else {
    for (const r of b.topRisks) {
      ensure(22);
      const rowTop = y;
      // rating chip
      const label = r.rating.toUpperCase();
      const chipW = tw(label, 7, bold) + 14;
      box(M + 2, rowTop - 15, chipW, 13, {
        fill: RATING_COLOR[r.rating] ?? MUTED,
      });
      draw(label, M + 2 + 7, rowTop - 15 + 3.5, 7, WHITE, true);
      // control title (truncated to fit before exposure)
      const expo = r.penalty ? clean(r.penalty) : "";
      const expoW = expo ? tw(expo, 8.5, font) : 0;
      const titleX = M + 2 + chipW + 10;
      const titleMax = W - M - 2 - expoW - 14 - titleX;
      let title = clean(r.control);
      while (title.length > 4 && tw(title, 9.5, font) > titleMax)
        title = title.slice(0, -2);
      if (title !== clean(r.control))
        title = title.replace(/\s+\S*$/, "") + "...";
      draw(title, titleX, rowTop - 13, 9.5, INK);
      if (expo) drawR(expo, W - M - 2, rowTop - 13, 8.5, MUTED);
      y -= 21;
      hline(M + 2, W - M - 2, y + 3, rgb(0.93, 0.94, 0.96), 0.5);
    }
  }

  // ── Compliance journey (stepper) ──
  section("Compliance journey", 96);
  {
    const steps = b.journey;
    if (steps.length === 0) {
      ensure(16);
      draw("Journey not started.", M + 2, y - 10, 9, MUTED);
      y -= 16;
    } else {
      const jH = 56;
      ensure(jH);
      const top = y;
      const n = steps.length;
      const stepW = CW / n;
      const cy = top - 16;
      const nodeR = 9;
      const cxs = steps.map((_, i) => M + stepW * (i + 0.5));
      // connector line
      page.drawLine({
        start: { x: cxs[0], y: cy },
        end: { x: cxs[n - 1], y: cy },
        thickness: 2,
        color: HAIR,
      });
      // completed portion of connector
      const lastDone = steps.reduce(
        (acc, s, i) => (s.state !== "todo" ? i : acc),
        -1,
      );
      if (lastDone > 0) {
        page.drawLine({
          start: { x: cxs[0], y: cy },
          end: { x: cxs[lastDone], y: cy },
          thickness: 2,
          color: GOLD,
        });
      }
      steps.forEach((s, i) => {
        const cx = cxs[i];
        if (s.state === "done") {
          page.drawCircle({ x: cx, y: cy, size: nodeR, color: NAVY });
          drawC("v", cx, cy - 3.5, 9, WHITE, true);
        } else if (s.state === "current") {
          page.drawCircle({
            x: cx,
            y: cy,
            size: nodeR,
            color: WHITE,
            borderColor: GOLD,
            borderWidth: 2.5,
          });
          page.drawCircle({ x: cx, y: cy, size: 3.2, color: GOLD });
        } else {
          page.drawCircle({
            x: cx,
            y: cy,
            size: nodeR,
            color: WHITE,
            borderColor: HAIR,
            borderWidth: 1.5,
          });
        }
        // label under, wrapped to step width
        const lines = wrap(s.label, 7, stepW - 8).slice(0, 2);
        lines.forEach((ln, li) => {
          drawC(
            ln,
            cx,
            cy - nodeR - 11 - li * 9,
            7,
            s.state === "todo" ? MUTED : INK,
            s.state === "current",
          );
        });
      });
      y = top - jH;
    }
  }

  // ── Footer on every page ──
  const N = pages.length;
  pages.forEach((pg, i) => {
    pg.drawLine({
      start: { x: M, y: M + 20 },
      end: { x: W - M, y: M + 20 },
      color: HAIR,
      thickness: 0.6,
    });
    pg.drawText(
      winAnsi(clean(`${b.company}  ·  Confidential - Board use only`)),
      {
        x: M,
        y: M + 9,
        size: 8,
        font,
        color: MUTED,
      },
    );
    const pn = `Page ${i + 1} of ${N}`;
    pg.drawText(winAnsi(pn), {
      x: W - M - font.widthOfTextAtSize(winAnsi(pn), 8),
      y: M + 9,
      size: 8,
      font,
      color: MUTED,
    });
  });
  page = pages[N - 1];
  drawC(
    "Awareness & readiness tooling, not legal advice.",
    W / 2,
    M + 31,
    8,
    MUTED,
  );

  return pdf.save();
}
