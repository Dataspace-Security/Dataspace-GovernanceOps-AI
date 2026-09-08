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
import type { ReportModel } from "./report";

// ── House palette (shared with board-pdf.ts so all DPDP PDFs match) ──────
// Status + base colours come from src/lib/pdf/layout; the tints below are
// bespoke to the DPDP report/board chrome.
type Color = ReturnType<typeof rgb>;
const NAVY_LT = rgb(0.16, 0.24, 0.4);
const GOLD = rgb(0.72, 0.58, 0.27);
const HAIR = rgb(0.8, 0.83, 0.87);
const TINT = rgb(0.957, 0.965, 0.976);
const TRACK = rgb(0.89, 0.91, 0.94);
const WHITE = rgb(1, 1, 1);
const SUBTLE = rgb(0.74, 0.79, 0.88);
const NA = rgb(0.7, 0.73, 0.78);
const HAIR_LT = rgb(0.93, 0.94, 0.96);

const RATING_COLOR: Record<string, Color> = { high: BAD, med: WARN, low: OK };

export const REPORT_KINDS = ["executive", "management", "detailed"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

const KIND_TITLE: Record<ReportKind, string> = {
  executive: "Executive Compliance Report",
  management: "Management Action Plan",
  detailed: "Detailed Assessment Report",
};

/**
 * Helvetica StandardFont is WinAnsi-only — map the few non-Latin-1 glyphs we
 * emit to ASCII and strip the rest so drawText never throws. The middle dot
 * (U+00B7) used in maturity/role labels IS Latin-1, so it survives.
 */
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

const clamp = (n: number): number => Math.max(0, Math.min(100, n));
const cap = (s: string): string =>
  s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const priorityColor = (p: string): Color => {
  const s = (p ?? "").toLowerCase();
  if (/high|p1|critical|urgent/.test(s)) return BAD;
  if (/med|p2|moderate/.test(s)) return WARN;
  return OK;
};
const verdictWord = (pct: number): string =>
  pct >= 80 ? "ON TRACK" : pct >= 50 ? "IN PROGRESS" : "ACTION REQUIRED";

type Cell = { text: string; color?: Color; dot?: Color; bold?: boolean };

/**
 * Graphical, board-ready DPDP compliance report PDF. Pure builder over a
 * resolved ReportModel (so it renders standalone and is unit-testable). All
 * three kinds share one masthead, footer, section-header and table kit so the
 * exec / management / detailed PDFs read as one family.
 *
 * pdf-lib reminders honoured throughout: origin is bottom-left (y grows up);
 * there is no z-index so fills are painted before accents before text; arcs are
 * round-capped line-segment approximations swept clockwise by decreasing the
 * angle from 90deg (12 o'clock).
 */
export async function buildComplianceReportPdf(
  m: ReportModel,
  kind: ReportKind,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595;
  const H = 842;
  const M = 50;
  const CW = W - 2 * M; // 495

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;
  const docTitle = KIND_TITLE[kind];

  // ── primitive kit ──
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
  const vline = (x: number, y1: number, y2: number, col: Color, t = 0.6) =>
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
  const wrapLines = (s: string, size: number, maxW: number): string[] => {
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

  const contHeader = () => {
    draw(`${docTitle} (continued)`, M, y - 2, 9, MUTED);
    hline(M, W - M, y - 8, HAIR, 0.6);
    y -= 24;
  };
  const newPage = (cont: boolean) => {
    page = pdf.addPage([W, H]);
    pages.push(page);
    y = H - M;
    if (cont) contHeader();
  };
  // Returns true if it had to break to a new page (so callers can re-draw a
  // table header). Content floor is M + 34 = 84, clear of the footer band.
  const ensure = (h: number): boolean => {
    if (y - h < M + 34) {
      newPage(true);
      return true;
    }
    return false;
  };
  // `need` reserves header + first content block so a heading never orphans.
  const section = (title: string, need = 46) => {
    ensure(need);
    y -= 14;
    box(M, y - 18, CW, 18, { fill: NAVY });
    box(M, y - 18, 3, 18, { fill: GOLD });
    draw(title.toUpperCase(), M + 12, y - 18 + 5.5, 9.5, WHITE, true);
    y -= 18 + 12;
  };
  const para = (s: string, size = 10, color: Color = MUTED) => {
    for (const line of wrapLines(s, size, CW)) {
      ensure(size + 6);
      draw(line, M, y - size, size, color);
      y -= size + 4;
    }
  };
  const emptyLine = (s: string) => {
    ensure(16);
    draw(s, M + 2, y - 10, 9, MUTED);
    y -= 16;
  };
  // Shared table: TINT header band + hairline row dividers + per-cell
  // truncation + optional RAG dot/colour. Re-draws its header after a break.
  const table = (headers: string[], widths: number[], rows: Cell[][]) => {
    const drawHead = () => {
      box(M, y - 16, CW, 16, { fill: TINT, border: HAIR, bw: 0.6 });
      let hx = M;
      headers.forEach((h, i) => {
        draw(h.toUpperCase(), hx + 6, y - 11, 7.5, MUTED, true);
        hx += widths[i];
      });
      y -= 16;
    };
    ensure(36);
    drawHead();
    for (const row of rows) {
      if (ensure(18)) drawHead();
      let x = M;
      row.forEach((c, i) => {
        let textX = x + 6;
        if (c.dot) {
          page.drawCircle({ x: x + 9, y: y - 8, size: 3, color: c.dot });
          textX = x + 17;
        }
        const maxW = widths[i] - (textX - x) - 6;
        const f = c.bold ? bold : font;
        let s = winAnsi(clean(c.text));
        if (f.widthOfTextAtSize(s, 8.5) > maxW) {
          while (s.length > 1 && f.widthOfTextAtSize(s + "...", 8.5) > maxW)
            s = s.slice(0, -1);
          s = s.replace(/\s+\S*$/, "") + "...";
        }
        draw(s, textX, y - 11, 8.5, c.color ?? INK, c.bold);
        x += widths[i];
      });
      y -= 16;
      hline(M, W - M, y + 2, HAIR_LT, 0.4);
    }
  };

  // ── Masthead (page 1; navy band + gold underline + title block) ──
  newPage(false);
  const band = 92;
  box(0, H - band, W, band, { fill: NAVY });
  box(0, H - band, W, 4, { fill: GOLD });
  draw("DATASPACE GOVERNANCEOPS AI", M, H - 32, 8.5, SUBTLE, true);
  draw(docTitle, M, H - 58, 22, WHITE, true);
  draw(`${m.company}  ·  DPDP Act, 2023 Readiness`, M, H - 78, 11, SUBTLE);
  const pill = "CONFIDENTIAL";
  const pw = tw(pill, 8, bold) + 18;
  box(W - M - pw, H - 52, pw, 17, { fill: NAVY_LT });
  draw(pill, W - M - pw + 9, H - 52 + 5, 8, SUBTLE, true);
  y = H - band - 16;
  draw(
    `Prepared ${m.generatedAt.toISOString().slice(0, 10)}  ·  ${m.roleLabel}`,
    M,
    y,
    9,
    MUTED,
  );
  y -= 10;
  hline(M, W - M, y, HAIR, 0.8);
  y -= 16; // heroTop ~ 708

  if (kind === "executive") executiveBody();
  else if (kind === "management") managementBody();
  else detailedBody();

  // ── Footer on every page (page numbers drawn last, N now known) ──
  const N = pages.length;
  pages.forEach((pg, i) => {
    page = pg;
    hline(M, W - M, M + 22, HAIR, 0.6);
    draw(`${m.company}  ·  Confidential`, M, M + 10, 8, MUTED);
    drawR(`Page ${i + 1} of ${N}`, W - M, M + 10, 8, MUTED);
  });
  page = pages[N - 1];
  drawC(
    "DPDP self-assessment readiness tooling, not legal advice.",
    W / 2,
    M + 30,
    8,
    MUTED,
  );

  return pdf.save();

  // ── bodies ──────────────────────────────────────────────────────────

  function executiveBody() {
    const heroTop = y;

    // Readiness gauge (left)
    const gcx = M + 74;
    const gcy = heroTop - 78;
    const R = 56;
    const T = 14;
    arc(gcx, gcy, R, 0, 360, TRACK, T);
    const pct = clamp(m.readiness);
    if (pct > 0) arc(gcx, gcy, R, 90, 90 - (360 * pct) / 100, tone(pct), T);
    drawC(`${m.readiness}%`, gcx, gcy - 4, 30, NAVY, true);
    drawC("READINESS", gcx, gcy + 16, 7.5, MUTED, true);
    drawC(m.maturityLabel, gcx, heroTop - 152, 9, INK, true);

    // Verdict chip + 2x2 KPI tiles (right)
    const rx = M + 158;
    const rw = W - M - rx; // 337
    box(rx, heroTop - 26, rw, 26, { fill: tone(m.readiness) });
    drawC(
      verdictWord(m.readiness),
      rx + rw / 2,
      heroTop - 26 + 8,
      12,
      WHITE,
      true,
    );

    const kGap = 12;
    const kw = (rw - kGap) / 2;
    const kh = 58;
    const kTilesTop = heroTop - 38;
    const tiles: { label: string; value: string; col: Color }[] = [
      { label: "Controls", value: String(m.counts.controls), col: NAVY },
      {
        label: "Open gaps",
        value: String(m.counts.openGaps),
        col: m.counts.openGaps > 0 ? BAD : OK,
      },
      {
        label: "Blocked",
        value: String(m.counts.blocked),
        col: m.counts.blocked > 0 ? WARN : MUTED,
      },
      {
        label: "Evidence",
        value: String(m.counts.evidence),
        col: m.counts.evidence > 0 ? OK : MUTED,
      },
    ];
    tiles.forEach((t, i) => {
      const c = i % 2;
      const r = Math.floor(i / 2);
      const tx = rx + c * (kw + kGap);
      const ty = kTilesTop - r * (kh + 12);
      box(tx, ty - kh, kw, kh, { fill: TINT, border: HAIR, bw: 0.8 });
      box(tx, ty - kh, 3, kh, { fill: t.col });
      draw(t.label.toUpperCase(), tx + 12, ty - 18, 7, MUTED, true);
      draw(t.value, tx + 12, ty - 46, 22, t.col, true);
    });
    y = heroTop - 176;

    // Readiness estimator strip
    section("Readiness estimator");
    {
      box(M, y - 44, CW, 44, { fill: TINT, border: HAIR, bw: 0.6 });
      vline(M + 165, y - 44, y, HAIR, 0.6);
      vline(M + 330, y - 44, y, HAIR, 0.6);
      const cells: [string, string][] = [
        ["Effort", m.effort ? cap(m.effort) : "—"],
        ["Timeline", m.estimatedDays ? `${m.estimatedDays} days` : "—"],
        ["Budget", m.budgetBand ?? "—"],
      ];
      const cellX = [M, M + 165, M + 330];
      cells.forEach(([label, val], i) => {
        draw(label.toUpperCase(), cellX[i] + 14, y - 16, 7, MUTED, true);
        draw(val, cellX[i] + 14, y - 34, 13, INK, true);
      });
      y -= 56;
    }

    // Framework score bars
    section("By framework");
    if (m.frameworks.length === 0) emptyLine("No framework scores yet.");
    for (const f of m.frameworks) {
      ensure(34);
      draw(f.name, M + 2, y - 10, 10, INK, true);
      draw(f.maturity, M + 2, y - 20, 7, MUTED);
      drawR(`${f.score}%`, W - M - 2, y - 10, 10, NAVY, true);
      box(M + 2, y - 30, CW - 4, 6, { fill: TRACK });
      box(M + 2, y - 30, Math.max(2, ((CW - 4) * clamp(f.score)) / 100), 6, {
        fill: tone(f.score),
      });
      y -= 34;
    }

    // Control coverage — one segmented bar + legend
    section("Control coverage");
    {
      const c = m.counts;
      const total = c.implemented + c.partial + c.notImplemented + c.na;
      const segs: { label: string; n: number; col: Color }[] = [
        { label: "Implemented", n: c.implemented, col: OK },
        { label: "Partial", n: c.partial, col: WARN },
        { label: "Not implemented", n: c.notImplemented, col: BAD },
        { label: "N/A", n: c.na, col: NA },
      ];
      if (total <= 0) emptyLine("No controls assessed.");
      else {
        ensure(54);
        const by = y - 22;
        box(M, by, CW, 22, { fill: TINT });
        let cx = M;
        for (const s of segs) {
          if (s.n <= 0) continue;
          const w = Math.max(1, (CW * s.n) / total);
          box(cx, by, w, 22, { fill: s.col });
          if (w > tw(String(s.n), 8, bold) + 10)
            drawC(String(s.n), cx + w / 2, by + 7, 8, WHITE, true);
          cx += w;
        }
        const ly = by - 18;
        const chipW = CW / 4;
        segs.forEach((s, j) => {
          const chipX = M + j * chipW;
          box(chipX, ly - 9, 9, 9, { fill: s.col });
          draw(s.label, chipX + 13, ly - 8, 8, INK);
          const sharePct = Math.round((100 * s.n) / total);
          drawR(
            `${s.n} · ${sharePct}%`,
            chipX + chipW - 6,
            ly - 8,
            8,
            MUTED,
            true,
          );
        });
        y = ly - 18;
      }
    }

    // Peer benchmark (optional)
    if (m.benchmark) {
      section("Peer benchmark");
      const b = m.benchmark;
      box(M, y - 40, CW, 40, { fill: TINT, border: HAIR, bw: 0.6 });
      const stats: [string, string][] = [
        [`${m.readiness}%`, "You"],
        [`${b.avgReadiness}%`, `${b.industry} avg`],
        [`${b.p90}%`, "Top 10%"],
      ];
      const sw = CW / 3;
      stats.forEach(([v, l], i) => {
        draw(v, M + i * sw + 14, y - 25, 16, NAVY, true);
        draw(l, M + i * sw + 14, y - 34, 7.5, MUTED);
      });
      y -= 46;
      draw(
        `Anonymised peer comparison (k >= 5). ${m.readiness >= b.avgReadiness ? "Above" : "Below"} average.${m.reviewDueDate ? `  Next review ${m.reviewDueDate}.` : ""}`,
        M + 2,
        y,
        8,
        MUTED,
      );
      y -= 12;
    }

    // Top risks
    section("Top risks");
    if (m.topRisks.length === 0) {
      ensure(36);
      box(M, y - 34, CW, 34, { fill: TINT, border: HAIR, bw: 0.6 });
      box(M, y - 34, 5, 34, { fill: OK });
      drawC(
        "No high-priority risks open. On track.",
        W / 2,
        y - 20,
        10,
        INK,
        true,
      );
      y -= 42;
    } else {
      for (const r of m.topRisks) {
        ensure(24);
        const rowTop = y;
        const label = r.rating.toUpperCase();
        const badgeW = tw(label, 7, bold) + 14;
        box(M, rowTop - 15, badgeW, 14, {
          fill: RATING_COLOR[r.rating] ?? MUTED,
        });
        drawC(label, M + badgeW / 2, rowTop - 15 + 4, 7, WHITE, true);
        const reason = r.reason ? clean(r.reason) : "";
        const reasonW = reason ? tw(reason, 8.5, font) : 0;
        const titleX = M + badgeW + 10;
        const titleMax = W - M - 2 - reasonW - 14 - titleX;
        let title = clean(r.control);
        while (title.length > 4 && tw(title, 9.5, bold) > titleMax)
          title = title.slice(0, -2);
        if (title !== clean(r.control))
          title = title.replace(/\s+\S*$/, "") + "...";
        draw(title, titleX, rowTop - 12, 9.5, INK, true);
        if (reason) drawR(reason, W - M - 2, rowTop - 12, 8.5, MUTED);
        y -= 21;
        hline(M + 2, W - M - 2, y + 3, HAIR_LT, 0.5);
      }
    }

    // Executive summary (optional; flows to page 2 if needed)
    if (m.executiveSummary) {
      section(m.aiGenerated ? "AI summary" : "Summary");
      para(m.executiveSummary, 10, INK);
    }
  }

  function managementBody() {
    section("Management action plan");
    if (m.actionPlan.length === 0) {
      emptyLine(
        "No action-plan items yet. Accept action-plan items to populate.",
      );
      return;
    }
    table(
      ["Priority", "Activity", "Owner", "Due"],
      [72, 233, 120, 70],
      m.actionPlan.map((e) => [
        { text: cap(e.priority), dot: priorityColor(e.priority), bold: true },
        {
          text: e.activity + (e.blocked ? " (blocked)" : ""),
          color: e.blocked ? BAD : INK,
        },
        { text: e.ownerRole ?? "—" },
        { text: `${e.dueInDays}d` },
      ]),
    );
  }

  function detailedBody() {
    if (m.executiveSummary) {
      section("Executive summary");
      para(m.executiveSummary, 10, INK);
      y -= 2;
    }
    section("Classification");
    para(
      `${m.company} is classified as a ${m.roleLabel}. ${m.rationale}`,
      10,
      INK,
    );
    para(
      `Overall readiness is ${m.readiness}% (${m.maturityLabel}). Estimated effort ${m.effort ?? "—"}, timeline ${m.estimatedDays ?? "—"} days, budget ${m.budgetBand ?? "—"}. ${m.counts.openGaps} open gaps across ${m.counts.controls} controls; ${m.counts.blocked} items blocked by unmet prerequisites.`,
      10,
      MUTED,
    );
    y -= 4;

    if (m.roadmap && m.roadmap.length) {
      section("Remediation roadmap");
      for (const p of m.roadmap) {
        ensure(30);
        draw(`Phase ${p.phase}: ${p.title}`, M + 2, y - 10, 10, INK, true);
        y -= 16;
        para(p.focus, 9, MUTED);
        y -= 4;
      }
    }

    section("Control-by-control");
    table(
      ["Code", "Control", "Status", "Evidence"],
      [85, 220, 95, 95],
      m.controls.map((c) => {
        const ev = c.items.reduce((n, i) => n + i.evidenceCount, 0);
        const evv = c.items.reduce((n, i) => n + i.evidenceVerified, 0);
        const status: Cell =
          c.score === null
            ? { text: "N/A", color: NA }
            : { text: `${c.statusLabel} (${c.score}%)`, color: tone(c.score) };
        return [
          { text: c.code, bold: true },
          { text: c.title },
          status,
          { text: `${ev} (${evv}v)` },
        ];
      }),
    );
  }
}
