import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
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
import { prisma } from "@/lib/prisma";
import { getDashboardData } from "./dashboard";
import {
  getControlsBoard,
  getControlHealth,
  getProgramHealth,
} from "@/lib/program/queries";
import { getDsrCounts } from "@/lib/dsr/queries";
import { getTrustScoreForOrg } from "@/lib/program/trust-score";
import { getAuditReadiness } from "@/lib/program/audit-readiness";
import { getConsentOverview } from "@/lib/consent/queries";
import { getIncidentCounts } from "@/lib/incident/queries";
import { getDpaGapCount } from "@/lib/processor/queries";
import { getDpiaPackSection } from "@/lib/dpia/queries";
import { getDataStoreCounts } from "@/lib/governance/data-store-queries";
import { getPersonnelStats } from "@/lib/governance/personnel-queries";
import { getRetentionWorklist } from "@/lib/governance/retention-queries";
import { getChildrenSummary } from "@/lib/governance/children-queries";
import { getSdfSummary } from "@/lib/governance/sdf-queries";
import { getCrossBorderSummary } from "@/lib/governance/cross-border-queries";
import { getPrivacyNoticeSummary } from "@/lib/governance/privacy-notice-queries";
import { getConsentManagerSummary } from "@/lib/governance/consent-manager-queries";
import { getSebiPackSummary } from "@/lib/sebi/pack";
import { getIsoPackSummary } from "@/lib/iso/pack";

/**
 * Sprint 33 — DPDP Audit Pack. A single regulator-ready snapshot composed from
 * the aggregators already shipped. Read-only; no new model. The pure summary is
 * unit-tested; the DB-backed getAuditPack assembles the sections for the PDF.
 *
 * Sprint 34 — Polish. getAuditPack accepts scoping options (framework + an
 * activity date-range); buildAuditPackPdf is shared by the .pdf and .zip routes.
 */

export type AuditPackSummaryInput = {
  trustScore: number;
  auditReadiness: { auditReady: number }[];
  dsr: { open: number; overdue: number };
  incident: { open: number; overdue: number };
  consentRequiredGaps: number;
  consentReconsentDue: number;
  dpaGaps: number;
};

export type AuditPackSummary = {
  trustScore: number;
  auditReadyAvg: number;
  openItems: number;
};

/** Pure headline: average audit-readiness + total items needing attention. */
export function summarizeAuditPack(i: AuditPackSummaryInput): AuditPackSummary {
  const auditReadyAvg = i.auditReadiness.length
    ? Math.round(
        i.auditReadiness.reduce((s, f) => s + f.auditReady, 0) /
          i.auditReadiness.length,
      )
    : 0;
  const openItems =
    i.dsr.open +
    i.incident.open +
    i.consentRequiredGaps +
    i.consentReconsentDue +
    i.dpaGaps;
  return { trustScore: i.trustScore, auditReadyAvg, openItems };
}

/** Pure: keep only rows matching the framework key; null/undefined → keep all. */
export function scopeByFramework<T>(
  rows: T[],
  key: string | null | undefined,
  keyOf: (r: T) => string,
): T[] {
  if (!key) return rows;
  return rows.filter((r) => keyOf(r) === key);
}

/** Pure: inclusive date-range predicate; null bounds are open-ended. */
export function inRange(
  d: Date,
  from?: Date | null,
  to?: Date | null,
): boolean {
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

export type AuditPackOptions = {
  framework?: string | null;
  from?: Date | null;
  to?: Date | null;
  /** Omit the internal activity trail (used for public/anonymous packs). */
  includeActivity?: boolean;
};

export type AuditPack = Awaited<ReturnType<typeof getAuditPack>>;

export async function getAuditPack(orgId: string, opts: AuditPackOptions = {}) {
  const framework = opts.framework ?? null;
  const from = opts.from ?? null;
  const to = opts.to ?? null;
  const includeActivity = opts.includeActivity !== false;

  const [
    org,
    trust,
    health,
    dash,
    allReadiness,
    board,
    controlHealth,
    dsr,
    incident,
    consent,
    dpaGaps,
    dpia,
    dataStores,
    personnel,
    retentionWorklist,
    retentionPolicyCount,
    contactRows,
    nomineeCount,
    breachNoticeRows,
    childrenSummary,
    childrenProfile,
    sdfSummaryData,
    crossBorderData,
    privacyNoticeData,
    consentManagerData,
    sebiSummary,
    isoSummary,
  ] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
    getTrustScoreForOrg(orgId),
    getProgramHealth(orgId),
    getDashboardData(orgId),
    getAuditReadiness(orgId),
    getControlsBoard(orgId, framework ?? undefined),
    getControlHealth(orgId),
    getDsrCounts(orgId),
    getIncidentCounts(orgId),
    getConsentOverview(orgId),
    getDpaGapCount(orgId),
    getDpiaPackSection(orgId),
    getDataStoreCounts(orgId),
    getPersonnelStats(orgId),
    getRetentionWorklist(orgId, new Date()),
    prisma.retentionPolicy.count({ where: { orgId } }),
    prisma.governanceContact.findMany({
      where: { orgId },
      select: { role: true, published: true },
    }),
    prisma.nominee.count({ where: { orgId } }),
    prisma.breachNotice.findMany({
      where: { orgId },
      select: { status: true },
    }),
    getChildrenSummary(orgId),
    prisma.companyProfile.findFirst({
      where: { orgId },
      select: { processesChildren: true, likelySDF: true, crossBorder: true },
    }),
    getSdfSummary(orgId),
    getCrossBorderSummary(orgId),
    getPrivacyNoticeSummary(orgId),
    getConsentManagerSummary(orgId),
    getSebiPackSummary(orgId),
    getIsoPackSummary(orgId),
  ]);

  // Framework scoping (pure).
  const auditReadiness = scopeByFramework(
    allReadiness,
    framework,
    (r) => r.framework,
  );
  const frameworks = scopeByFramework(dash.frameworks, framework, (f) => f.key);
  const frameworkLabel = framework
    ? (allReadiness.find((r) => r.framework === framework)?.name ??
      dash.frameworks.find((f) => f.key === framework)?.name ??
      framework)
    : "All frameworks";

  // Evidence count by control category, framework-scoped via control mappings.
  // API-14: synthesised (simulated) connector evidence is excluded from the
  // pack — a regulator-facing export must not count evidence that was never
  // collected.
  const evidence = await prisma.evidence.findMany({
    where: { item: { assessment: { orgId } }, isSimulated: false },
    select: {
      item: {
        select: {
          control: {
            select: {
              category: true,
              mappings: { select: { framework: { select: { key: true } } } },
            },
          },
        },
      },
    },
  });
  const evidenceByCategory = new Map<string, number>();
  for (const e of evidence) {
    const ctrl = e.item.control;
    if (
      framework &&
      !ctrl.mappings.some((m) => m.framework.key === framework)
    ) {
      continue;
    }
    evidenceByCategory.set(
      ctrl.category,
      (evidenceByCategory.get(ctrl.category) ?? 0) + 1,
    );
  }

  // Recent audited activity for this org's users (date-ranged or recent 50).
  let activity: { action: string; target: string | null; at: string }[] = [];
  if (includeActivity) {
    const orgUsers = await prisma.user.findMany({
      where: { orgId },
      select: { id: true },
    });
    const ranged = Boolean(from || to);
    const rows = await prisma.auditLog.findMany({
      where: {
        actorId: { in: orgUsers.map((u) => u.id) },
        ...(ranged
          ? {
              createdAt: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: ranged ? 500 : 50,
      select: { action: true, target: true, createdAt: true },
    });
    activity = rows.map((a) => ({
      action: a.action,
      target: a.target,
      at: a.createdAt.toISOString().slice(0, 16).replace("T", " "),
    }));
  }

  const controlStatus = {
    implemented: board.filter((c) => c.status === "implemented").length,
    inProgress: board.filter((c) => c.status === "in_progress").length,
    notStarted: board.filter((c) => c.status === "not_started").length,
  };
  const controlHealthCounts = {
    healthy: controlHealth.filter((c) => c.status === "healthy").length,
    warning: controlHealth.filter((c) => c.status === "warning").length,
    critical: controlHealth.filter((c) => c.status === "critical").length,
  };

  const summary = summarizeAuditPack({
    trustScore: trust.score,
    auditReadiness,
    dsr,
    incident,
    consentRequiredGaps: consent.requiredGaps,
    consentReconsentDue: consent.reconsentDue,
    dpaGaps,
  });

  return {
    org: org?.name ?? "Organisation",
    scope: {
      framework,
      frameworkLabel,
      from: from ? from.toISOString().slice(0, 10) : null,
      to: to ? to.toISOString().slice(0, 10) : null,
    },
    summary,
    health,
    trust,
    frameworks,
    auditReadiness,
    controlStatus,
    controlHealth: controlHealthCounts,
    evidenceByCategory: [...evidenceByCategory.entries()].map(
      ([category, count]) => ({
        category,
        count,
      }),
    ),
    dsr,
    incident,
    consent: {
      purposes: consent.purposes.map((p) => ({
        name: p.name,
        rate: p.rate,
        reconsentDue: p.reconsentDue,
      })),
      requiredGaps: consent.requiredGaps,
      reconsentDue: consent.reconsentDue,
    },
    dpaGaps,
    dpia,
    dataStores,
    personnel,
    retention: {
      policies: retentionPolicyCount,
      tracked: retentionWorklist.summary.total,
      overdue: retentionWorklist.summary.overdue,
      dueSoon: retentionWorklist.summary.dueSoon,
      onHold: retentionWorklist.summary.onHold,
    },
    contacts: {
      dpoPublished: contactRows.some((c) => c.role === "dpo" && c.published),
      grievanceSet: contactRows.some((c) => c.role === "grievance"),
      nominees: nomineeCount,
    },
    breachNotices: {
      total: breachNoticeRows.length,
      dispatched: breachNoticeRows.filter((n) => n.status === "dispatched")
        .length,
    },
    children: {
      processesChildren: childrenProfile?.processesChildren ?? false,
      configured: childrenSummary.readiness.configured,
      consentFlowReady: childrenSummary.readiness.consentFlowReady,
      trackingRestricted: childrenSummary.readiness.trackingRestricted,
      targetedAdsRestricted: childrenSummary.readiness.targetedAdsRestricted,
      detrimentAssessed: childrenSummary.readiness.detrimentAssessed,
      verified: childrenSummary.tally.verified,
      pending: childrenSummary.tally.pending,
    },
    sdf: {
      likelySDF: childrenProfile?.likelySDF ?? false,
      classified: sdfSummaryData.config.classified,
      configured: sdfSummaryData.readiness.configured,
      dpoAppointed: sdfSummaryData.readiness.dpoAppointed,
      independentAuditor: sdfSummaryData.readiness.independentAuditor,
      periodicDpiaCurrent: sdfSummaryData.readiness.periodicDpiaCurrent,
      periodicAuditCurrent: sdfSummaryData.readiness.periodicAuditCurrent,
      auditsCompleted: sdfSummaryData.audits.completed,
    },
    crossBorder: {
      crossBorder: childrenProfile?.crossBorder ?? false,
      active: crossBorderData.readiness.active,
      restricted: crossBorderData.readiness.restricted,
      missingBasis: crossBorderData.readiness.missingBasis,
      configured: crossBorderData.readiness.configured,
      restrictedCountries: crossBorderData.restrictedCountries.length,
    },
    privacyNotice: {
      published: privacyNoticeData.readiness.published,
      configured: privacyNoticeData.readiness.configured,
      version: privacyNoticeData.notice?.version ?? 0,
      languages: privacyNoticeData.readiness.completeLanguages.length,
      publicShared: privacyNoticeData.notice?.publicEnabled ?? false,
    },
    consentManager: {
      connected:
        !!consentManagerData.config?.enabled &&
        !!consentManagerData.config?.hasSecret,
      provider: consentManagerData.config?.provider ?? null,
      eventsTotal: consentManagerData.tally.total,
      eventsVerified: consentManagerData.tally.verified,
      withdrawals: consentManagerData.tally.withdrawals,
    },
    sebi: sebiSummary,
    iso: isoSummary,
    activity,
  };
}

// ── PDF rendering (shared by /api/audit-pack.pdf and .zip) ───────────
type Color = ReturnType<typeof rgb>;
const NAVY_LT = rgb(0.16, 0.24, 0.4);
const BLUE = rgb(0.16, 0.34, 0.56);
const WHITE = rgb(1, 1, 1);
const SUBTLE = rgb(0.72, 0.78, 0.88);
const HAIR = rgb(0.8, 0.83, 0.87);
const TINT = rgb(0.957, 0.965, 0.976);
const TRACK = rgb(0.9, 0.92, 0.95);

function clean(s: string): string {
  return s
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

/** Render an AuditPack to PDF bytes. Corporate layout: navy masthead, KPI
 *  ribbon, navy section bars with right-aligned metric rows, readiness bars and
 *  a paginated footer. Used by the private and public routes. */
export async function buildAuditPackPdf(p: AuditPack): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595;
  const H = 842;
  const M = 50;
  const CW = W - 2 * M;
  const cxc = W / 2;

  const pages: import("pdf-lib").PDFPage[] = [];
  let page!: import("pdf-lib").PDFPage;
  let y = 0;

  const tw = (s: string, size: number, b?: boolean) =>
    (b ? bold : font).widthOfTextAtSize(winAnsi(clean(s)), size);
  const draw = (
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
  const drawR = (
    s: string,
    xr: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) => draw(s, xr - tw(s, size, b), yy, size, col, b);
  const drawC = (
    s: string,
    xc: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) => draw(s, xc - tw(s, size, b) / 2, yy, size, col, b);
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
    const words = clean(s).split(/\s+/).filter(Boolean);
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
    draw("DPDP Audit Pack (continued)", M, y - 2, 9, MUTED, false);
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

  // One navy section bar; mutates y.
  const section = (title: string) => {
    ensure(34);
    y -= 12;
    box(M, y - 17, CW, 17, { fill: NAVY });
    draw(title.toUpperCase(), M + 9, y - 17 + 5, 9, WHITE, true);
    y -= 17 + 9;
  };
  // Label (left, muted) + value (right, bold, optionally coloured).
  const metric = (label: string, value: string, col: Color = INK) => {
    ensure(17);
    draw(label, M + 2, y - 11, 10, MUTED, false);
    drawR(value, W - M - 2, y - 11, 10, col, true);
    y -= 17;
  };
  const note = (s: string, col: Color = MUTED, size = 9) => {
    for (const ln of wrap(s, size, CW - 4)) {
      ensure(size + 5);
      draw(ln, M + 2, y - size, size, col, false);
      y -= size + 4;
    }
  };
  // Labelled progress bar with right %, optional sub-line.
  const barRow = (label: string, pct: number, sub?: string) => {
    ensure(sub ? 34 : 26);
    draw(label, M + 2, y - 10, 10, INK, false);
    drawR(`${pct}%`, W - M - 2, y - 10, 10, NAVY, true);
    const by = y - 22;
    box(M + 2, by, CW - 4, 5, { fill: TRACK });
    const w = ((CW - 4) * Math.max(0, Math.min(100, pct))) / 100;
    box(M + 2, by, Math.max(2, w), 5, { fill: tone(pct) });
    y -= 26;
    if (sub) {
      draw(sub, M + 2, y - 8, 8.5, MUTED, false);
      y -= 14;
    }
  };

  // ── Masthead (full-bleed navy) ──
  newPage(false);
  const bandH = 94;
  box(0, H - bandH, W, bandH, { fill: NAVY });
  draw("DATASPACE GOVERNANCEOPS AI", M, H - 32, 8.5, SUBTLE, true);
  draw("DPDP Audit Pack", M, H - 60, 23, WHITE, true);
  draw(p.org, M, H - 80, 11.5, SUBTLE, false);
  const pill = "CONFIDENTIAL";
  const pw = tw(pill, 8, true) + 18;
  box(W - M - pw, H - 50, pw, 17, { fill: NAVY_LT });
  draw(pill, W - M - pw + 9, H - 50 + 5, 8, SUBTLE, true);
  y = H - bandH - 22;

  const period =
    p.scope.from || p.scope.to
      ? `  ·  Period ${p.scope.from ?? "..."} to ${p.scope.to ?? "..."}`
      : "";
  draw(
    `Generated ${new Date().toISOString().slice(0, 10)}  ·  Scope: ${p.scope.frameworkLabel}${period}`,
    M,
    y,
    9,
    MUTED,
    false,
  );
  y -= 10;
  hline(M, W - M, y, HAIR, 0.8);
  y -= 18;

  // ── KPI ribbon ──
  const tiles: { label: string; value: string; unit?: string; color: Color }[] =
    [
      {
        label: "Trust Score",
        value: String(p.summary.trustScore),
        unit: "/100",
        color: tone(p.summary.trustScore),
      },
      {
        label: "Audit-ready (avg)",
        value: String(p.summary.auditReadyAvg),
        unit: "%",
        color: tone(p.summary.auditReadyAvg),
      },
      {
        label: "Open items",
        value: String(p.summary.openItems),
        color: p.summary.openItems > 0 ? BAD : OK,
      },
    ];
  const th = 58;
  const gapX = 12;
  const tWidth = (CW - gapX * (tiles.length - 1)) / tiles.length;
  ensure(th + 8);
  let tx = M;
  for (const t of tiles) {
    box(tx, y - th, tWidth, th, { fill: TINT, border: HAIR, bw: 0.8 });
    draw(t.label.toUpperCase(), tx + 11, y - 17, 7, MUTED, true);
    draw(t.value, tx + 11, y - 44, 22, t.color, true);
    if (t.unit)
      draw(
        t.unit,
        tx + 11 + tw(t.value, 22, true) + 3,
        y - 44,
        10,
        MUTED,
        false,
      );
    tx += tWidth + gapX;
  }
  y -= th + 6;

  const healthTone = /on.?track|good|strong|healthy/i.test(p.health.status)
    ? OK
    : /risk|warn|attention/i.test(p.health.status)
      ? WARN
      : BAD;
  metric("Program health", p.health.status, healthTone);
  note(p.health.reason);

  // ── Framework readiness ──
  section("Framework readiness");
  if (p.frameworks.length === 0) note("No framework scores yet.");
  for (const f of p.frameworks) barRow(f.name, f.score);

  // ── Audit readiness ──
  section("Audit readiness");
  if (p.auditReadiness.length === 0) note("No assessment yet.");
  for (const a of p.auditReadiness) {
    barRow(
      a.name,
      a.auditReady,
      `Controls ${a.controlsTested}%   ·   Evidence ${a.evidenceComplete}%   ·   Policies ${a.policiesApproved}%`,
    );
  }

  // ── Controls ──
  section("Controls");
  const cs = p.controlStatus;
  const totalC = cs.implemented + cs.inProgress + cs.notStarted;
  if (totalC > 0) {
    ensure(30);
    const by = y - 12;
    box(M + 2, by, CW - 4, 10, { fill: TRACK });
    let sx = M + 2;
    const seg = (n: number, col: Color) => {
      const w = ((CW - 4) * n) / totalC;
      if (w > 0) {
        box(sx, by, w, 10, { fill: col });
        sx += w;
      }
    };
    seg(cs.implemented, OK);
    seg(cs.inProgress, BLUE);
    seg(cs.notStarted, rgb(0.8, 0.82, 0.86));
    y -= 18;
    draw(
      `Implemented ${cs.implemented}   ·   In progress ${cs.inProgress}   ·   Not started ${cs.notStarted}`,
      M + 2,
      y - 9,
      9,
      MUTED,
      false,
    );
    y -= 16;
  } else {
    note("No controls yet.");
  }
  metric(
    "Control health",
    `${p.controlHealth.healthy} healthy · ${p.controlHealth.warning} warning · ${p.controlHealth.critical} critical`,
    p.controlHealth.critical > 0
      ? BAD
      : p.controlHealth.warning > 0
        ? WARN
        : OK,
  );

  // ── Evidence by category ──
  section("Evidence by category");
  if (p.evidenceByCategory.length === 0) note("No evidence collected yet.");
  for (const e of p.evidenceByCategory) {
    metric(e.category, `${e.count} item${e.count === 1 ? "" : "s"}`);
  }

  // ── Data principal requests & incidents ──
  section("Requests & incidents");
  metric("Data principal requests — open", String(p.dsr.open));
  metric(
    "Data principal requests — overdue",
    String(p.dsr.overdue),
    p.dsr.overdue > 0 ? BAD : INK,
  );
  metric("Breach / incidents — open", String(p.incident.open));
  metric(
    "Breach / incidents — overdue (72h)",
    String(p.incident.overdue),
    p.incident.overdue > 0 ? BAD : INK,
  );
  metric(
    "Breach notices — dispatched / drafted (S.8(6))",
    `${p.breachNotices.dispatched} / ${p.breachNotices.total}`,
  );

  // ── Consent posture ──
  section("Consent posture");
  metric(
    "Required-consent gaps",
    String(p.consent.requiredGaps),
    p.consent.requiredGaps > 0 ? WARN : OK,
  );
  metric(
    "Re-consent due",
    String(p.consent.reconsentDue),
    p.consent.reconsentDue > 0 ? WARN : INK,
  );
  for (const c of p.consent.purposes) {
    metric(
      c.name,
      `${c.rate}% grant${c.reconsentDue ? ` · ${c.reconsentDue} re-consent due` : ""}`,
      MUTED,
    );
  }

  // ── Processors & DPAs ──
  section("Processors & DPAs");
  metric(
    "Processor DPA gaps (missing/expiring)",
    String(p.dpaGaps),
    p.dpaGaps > 0 ? WARN : OK,
  );

  // ── DPIAs ──
  section("Data protection impact assessments");
  if (p.dpia.total === 0) {
    note("No DPIAs recorded.");
  } else {
    metric(
      "DPIAs",
      `${p.dpia.total} total · ${p.dpia.approved} approved · ${p.dpia.inReview} in review`,
    );
    metric(
      "High / severe residual risk",
      String(p.dpia.highResidual),
      p.dpia.highResidual > 0 ? BAD : OK,
    );
  }

  // ── Data inventory ──
  section("Data inventory (S.8)");
  if (p.dataStores.total === 0) {
    note("No data stores mapped.");
  } else {
    metric("Data stores", String(p.dataStores.total));
    metric(
      "Cross-border (S.16)",
      String(p.dataStores.crossBorder),
      p.dataStores.crossBorder > 0 ? WARN : INK,
    );
    metric(
      "Unencrypted",
      String(p.dataStores.unencrypted),
      p.dataStores.unencrypted > 0 ? BAD : OK,
    );
    metric(
      "High-risk stores",
      String(p.dataStores.highRisk),
      p.dataStores.highRisk > 0 ? WARN : INK,
    );
  }

  // ── Personnel ──
  section("Personnel & training (S.8(5))");
  if (p.personnel.total === 0) {
    note("No personnel mapped.");
  } else {
    metric("Active personnel", `${p.personnel.active} of ${p.personnel.total}`);
    metric(
      "Privacy-training coverage",
      `${p.personnel.coverage}%`,
      tone(p.personnel.coverage),
    );
    metric(
      "Stale access (offboarded, not revoked)",
      String(p.personnel.staleAccess),
      p.personnel.staleAccess > 0 ? BAD : OK,
    );
  }

  // ── Retention & erasure ──
  section("Retention & erasure (S.8(7))");
  if (p.retention.policies === 0 && p.retention.tracked === 0) {
    note("No retention policies or tracked data stores.");
  } else {
    metric("Retention policies", String(p.retention.policies));
    metric("Tracked data stores", String(p.retention.tracked));
    metric(
      "Overdue for erasure",
      String(p.retention.overdue),
      p.retention.overdue > 0 ? BAD : OK,
    );
    metric(
      "Due soon (30d)",
      String(p.retention.dueSoon),
      p.retention.dueSoon > 0 ? WARN : INK,
    );
    metric("On legal hold", String(p.retention.onHold));
  }

  // ── Governance contacts (S.8 DPO/contact, S.13 grievance, S.14 nominee) ──
  section("Governance contacts (S.8 / S.13 / S.14)");
  metric(
    "DPO / contact published",
    p.contacts.dpoPublished ? "Yes" : "No",
    p.contacts.dpoPublished ? OK : BAD,
  );
  metric(
    "Grievance officer designated",
    p.contacts.grievanceSet ? "Yes" : "No",
    p.contacts.grievanceSet ? OK : BAD,
  );
  metric("Nominations on record", String(p.contacts.nominees));

  // ── Children's data (S.9) ──
  if (p.children.processesChildren) {
    section("Children's data (S.9)");
    metric(
      "Section 9 safeguards",
      p.children.configured ? "All in place" : "Gaps",
      p.children.configured ? OK : BAD,
    );
    metric(
      "Verifiable parental consent",
      p.children.consentFlowReady ? "Yes" : "No",
      p.children.consentFlowReady ? OK : BAD,
    );
    metric(
      "No tracking of children (S.9(3))",
      p.children.trackingRestricted ? "Yes" : "No",
      p.children.trackingRestricted ? OK : BAD,
    );
    metric(
      "No targeted ads to children (S.9(3))",
      p.children.targetedAdsRestricted ? "Yes" : "No",
      p.children.targetedAdsRestricted ? OK : BAD,
    );
    metric(
      "Detriment assessed (S.9(2))",
      p.children.detrimentAssessed ? "Yes" : "No",
      p.children.detrimentAssessed ? OK : BAD,
    );
    metric(
      "Guardian consents",
      `${p.children.verified} verified · ${p.children.pending} pending`,
    );
  }

  // ── Significant Data Fiduciary (S.10) ──
  if (p.sdf.likelySDF) {
    section("Significant Data Fiduciary (S.10)");
    metric(
      "Section 10 duties",
      p.sdf.configured ? "All met" : "Gaps",
      p.sdf.configured ? OK : BAD,
    );
    metric(
      "DPO designated (S.10(2)(a))",
      p.sdf.dpoAppointed ? "Yes" : "No",
      p.sdf.dpoAppointed ? OK : BAD,
    );
    metric(
      "Independent data auditor (S.10(2)(b))",
      p.sdf.independentAuditor ? "Yes" : "No",
      p.sdf.independentAuditor ? OK : BAD,
    );
    metric(
      "Periodic DPIA current (S.10(2)(c))",
      p.sdf.periodicDpiaCurrent ? "Yes" : "No",
      p.sdf.periodicDpiaCurrent ? OK : BAD,
    );
    metric(
      "Periodic data audit current (S.10(2)(c))",
      p.sdf.periodicAuditCurrent ? "Yes" : "No",
      p.sdf.periodicAuditCurrent ? OK : BAD,
    );
    metric("Data audits completed", String(p.sdf.auditsCompleted));
  }

  // ── Cross-border transfers (S.16) ──
  if (p.crossBorder.crossBorder) {
    section("Cross-border transfers (S.16)");
    metric(
      "Transfers mapped",
      p.crossBorder.configured ? "Yes" : "Gaps",
      p.crossBorder.configured ? OK : BAD,
    );
    metric("Active transfers", String(p.crossBorder.active));
    metric(
      "Missing legal basis",
      String(p.crossBorder.missingBasis),
      p.crossBorder.missingBasis > 0 ? BAD : OK,
    );
    metric(
      "To restricted destinations (S.16(1))",
      String(p.crossBorder.restricted),
      p.crossBorder.restricted > 0 ? BAD : OK,
    );
    metric(
      "Restricted countries listed",
      String(p.crossBorder.restrictedCountries),
    );
  }

  // ── Privacy notice (S.5) ──
  section("Privacy notice (S.5)");
  metric(
    "Itemised notice published",
    p.privacyNotice.configured ? "Yes" : "No",
    p.privacyNotice.configured ? OK : BAD,
  );
  if (p.privacyNotice.version > 0) {
    metric("Published version", `v${p.privacyNotice.version}`);
  }
  metric("Languages available", String(p.privacyNotice.languages));
  metric("Public notice link", p.privacyNotice.publicShared ? "Shared" : "Off");

  // ── Consent Manager (S.6) ──
  section("Consent Manager (S.6)");
  metric(
    "Integration",
    p.consentManager.connected ? "Connected" : "Not connected",
    p.consentManager.connected ? OK : INK,
  );
  if (p.consentManager.provider) {
    metric("Provider", p.consentManager.provider);
  }
  metric(
    "Events (verified / total)",
    `${p.consentManager.eventsVerified} / ${p.consentManager.eventsTotal}`,
  );
  metric("Withdrawals received", String(p.consentManager.withdrawals));

  // ── SEBI CSCRF posture (only for SEBI-entitled REs) ──
  if (p.sebi) {
    const s = p.sebi;
    section("SEBI CSCRF posture");
    metric(
      "Cyber Capability Index",
      `${s.cciIndex ?? "-"}${s.cciBand ? ` (${s.cciBand})` : ""}`,
      NAVY,
    );
    metric(
      "VAPT",
      `${s.vapt.total} engagement(s) · ${s.vapt.open} open · ${s.vapt.openCritical} critical`,
      s.vapt.openCritical > 0 ? BAD : INK,
    );
    metric(
      "Cyber audits",
      `${s.cyberAudit.total} · ${s.cyberAudit.open} open · ${s.cyberAudit.overdue} overdue`,
    );
    metric(
      "Statutory submissions",
      `${s.submissions.overdue} overdue · ${s.submissions.pending} pending`,
      s.submissions.overdue > 0 ? BAD : INK,
    );
    metric(
      "Supply-chain SBOM coverage",
      `${s.supplyChain.sbomCoveragePct}% · ${s.supplyChain.concentrationRisk} concentration risk`,
    );
    metric(
      "Exceptions",
      `${s.exceptions.open} open · ${s.exceptions.openHighRisk} critical/high`,
      s.exceptions.openHighRisk > 0 ? BAD : INK,
    );
    metric(
      "SOC functional efficacy (latest)",
      s.soc.latestEfficacy !== null ? `${s.soc.latestEfficacy}%` : "-",
    );
  }

  // ── ISO/IEC 27001 posture (only for ISO-entitled orgs) ──
  if (p.iso) {
    const i = p.iso;
    section("ISO/IEC 27001:2022 posture");
    metric(
      "Statement of Applicability",
      `${i.soaCompletenessPct}% justified · ${i.soaImplemented}/${i.soaApplicable} controls implemented`,
      i.soaCompletenessPct >= 80 ? OK : i.soaCompletenessPct >= 50 ? WARN : BAD,
    );
    metric(
      "Clause conformance (4–10)",
      `${i.clausePct}%`,
      i.clausePct >= 80 ? OK : i.clausePct >= 50 ? WARN : BAD,
    );
    metric(
      "Evidence coverage",
      `${i.evidencePct}% · ${i.evidenceWithEvidence}/${i.evidenceApplicable} applicable controls`,
      i.evidencePct >= 80 ? OK : i.evidencePct >= 50 ? WARN : BAD,
    );
    metric(
      "Stale evidence (expired / expiring)",
      String(i.staleEvidence),
      i.staleEvidence > 0 ? WARN : OK,
    );
    metric(
      "Control ownership",
      `${i.ownedControls}/${i.evidenceApplicable} applicable controls have an owner`,
      i.ownedControls >= i.evidenceApplicable && i.evidenceApplicable > 0
        ? OK
        : INK,
    );
    metric(
      "Risk treatment coverage",
      `${i.riskCoveragePct}% · ${i.riskOpen} open risk(s)`,
    );
    metric(
      "Controls risk-justified (6.1.3)",
      `${i.controlsWithRisk} of applicable · ${i.controlRiskCoveragePct}%`,
      i.controlRiskCoveragePct >= 80
        ? OK
        : i.controlRiskCoveragePct >= 50
          ? WARN
          : BAD,
    );
    metric(
      "Traceability gaps",
      `${i.controlsWithoutRisk} control(s) without risk · ${i.untreatedRisks} risk(s) without control`,
      i.controlsWithoutRisk > 0 || i.untreatedRisks > 0 ? WARN : OK,
    );
    metric(
      "Risk heat map (6.1.3)",
      i.riskActiveScored === 0
        ? "no active risks scored"
        : `inherent ${i.riskInherentCritical} crit / ${i.riskInherentHigh} high · residual ${i.riskResidualRecorded}/${i.riskActiveScored} · ${i.riskBandImproved} reduced a band`,
      i.riskInherentCritical > 0 || i.riskResidualMissing > 0 ? WARN : OK,
    );
    metric(
      "Risk burndown (6.1.3)",
      i.riskBurndownSnapshots === 0
        ? "no snapshots captured"
        : `${i.riskBurndownElevated} elevated now · ${i.riskBurndownDirection} · ${i.riskBurndownSnapshots} snapshot(s)`,
      i.riskBurndownDelta > 0 ? WARN : i.riskBurndownElevated === 0 ? OK : WARN,
    );
    metric(
      "Asset inventory (5.9 / 5.12)",
      `${i.assetsActive} active · ${i.assetsOwned}/${i.assetsActive} owned (${i.assetsOwnedPct}%) · ${i.assetsSensitive} sensitive`,
      i.assetsActive === 0 ? WARN : i.assetsUnowned > 0 ? WARN : OK,
    );
    metric(
      "Supplier security (5.19–5.23)",
      `${i.suppliersActive} active · ${i.suppliersWithAgreement}/${i.suppliersActive} with agreement (${i.suppliersAgreementPct}%) · ${i.suppliersCritical} critical · ${i.suppliersOverdueReviews} review(s) overdue`,
      i.suppliersActive === 0
        ? OK
        : i.suppliersWithoutAgreement > 0 || i.suppliersOverdueReviews > 0
          ? WARN
          : OK,
    );
    metric(
      "Continuity & ICT readiness (5.29 / 5.30)",
      i.continuityActive === 0
        ? "no continuity plans"
        : `${i.continuityActive} plan(s) · ${i.continuityTested}/${i.continuityActive} tested (${i.continuityTestedPct}%) · ${i.continuityCritical} critical · ${i.continuityOverdueTests} test(s) overdue`,
      i.continuityActive === 0
        ? NAVY
        : i.continuityOverdueTests > 0 || i.continuityUntested > 0
          ? WARN
          : OK,
    );
    metric(
      "Vulnerabilities & backups (8.8 / 8.13)",
      i.vulnOpen === 0 && i.vulnResolvedPct === 100
        ? "no open items"
        : `${i.vulnOpen} open · ${i.vulnOpenElevated} critical/high · ${i.vulnOverdue} overdue · ${i.vulnResolvedPct}% resolved · ${i.vulnOpenBackups} backup test(s) open`,
      i.vulnOverdue > 0 || i.vulnOpenElevated > 0
        ? WARN
        : i.vulnOpen > 0
          ? WARN
          : OK,
    );
    metric(
      "Access reviews (5.18)",
      i.accessReviewsTotal === 0
        ? "no campaigns logged"
        : `${i.accessReviewsCompletedPct}% complete · ${i.accessReviewsOpen} open · ${i.accessReviewsOverdue} overdue · ${i.accessRevoked} access revoked`,
      i.accessReviewsTotal === 0
        ? NAVY
        : i.accessReviewsOverdue > 0
          ? WARN
          : OK,
    );
    metric(
      "Objectives (6.2)",
      `${i.objectivesActive} active · ${i.objectivesMeasurable} measurable · ${i.objectivesAvgProgressPct}% avg`,
      i.objectivesMeasurable === 0 || i.objectivesOverdue > 0 ? WARN : OK,
    );
    metric(
      "Monitoring (9.1)",
      `${i.measuresActive} measures · ${i.measuresWithResult} with results · ${i.measuresCurrentPct}% current · ${i.measurementsRecorded} reading(s) recorded`,
      i.measuresWithResult === 0 || i.measuresOverdue > 0 ? WARN : OK,
    );
    metric(
      "Competence (7.2)",
      `${i.competenceMet}/${i.competenceTotal} roles competent · ${i.competenceWithEvidence} evidenced`,
      i.competenceGaps > 0 ||
        (i.competenceTotal > 0 && i.competenceWithEvidence === 0)
        ? WARN
        : OK,
    );
    metric(
      "Communication (7.4)",
      `${i.communicationActive} planned · ${i.communicationPerformed} performed · ${i.communicationCurrentPct}% current`,
      i.communicationActive > 0 &&
        (i.communicationPerformed === 0 || i.communicationOverdue > 0)
        ? WARN
        : OK,
    );
    metric(
      "Awareness (7.3)",
      `${i.awarenessActive} activities · ${i.awarenessAvgCompletionPct}% avg completion · topics ${i.awarenessCoversAllTopics ? "covered" : "incomplete"}`,
      i.awarenessActive > 0 &&
        i.awarenessCoversAllTopics &&
        i.awarenessOverdue === 0
        ? OK
        : WARN,
    );
    metric(
      "Documented information (7.5)",
      `${i.documentedInfoPresent}/${i.documentedInfoTotal} mandatory items held`,
      i.documentedInfoPresent >= i.documentedInfoTotal ? OK : WARN,
    );
    metric(
      "Legal & regulatory (5.31)",
      i.legalTotal === 0
        ? "no requirements recorded"
        : `${i.legalAddressed}/${i.legalTotal} addressed (${i.legalAddressedPct}%) · ${i.legalGaps} gap(s) · ${i.legalOverdueReviews} review(s) overdue`,
      i.legalTotal === 0 || i.legalGaps > 0 || i.legalOverdueReviews > 0
        ? WARN
        : OK,
    );
    metric(
      "Context & issues (4.1)",
      i.contextLive === 0
        ? "no issues recorded"
        : `${i.contextLive} live (${i.contextInternal} internal / ${i.contextExternal} external) · ${i.contextThreats} threat(s) · ${i.contextAddressedPct}% with implication · ${i.contextOverdueReviews} review(s) overdue`,
      i.contextLive === 0 ||
        !i.contextBalanced ||
        i.contextAddressedPct < 100 ||
        i.contextOverdueReviews > 0
        ? WARN
        : OK,
    );
    metric(
      "Interested parties (4.2)",
      i.partiesActive === 0
        ? "no parties recorded"
        : `${i.partiesAddressed}/${i.partiesActive} addressed (${i.partiesAddressedPct}%) · ${i.partiesOverdueReviews} review(s) overdue`,
      i.partiesActive === 0 ||
        i.partiesAddressed < i.partiesActive ||
        i.partiesOverdueReviews > 0
        ? WARN
        : OK,
    );
    metric(
      "Planning of changes (6.3)",
      i.changesTotal === 0
        ? "no changes logged"
        : `${i.changesImplemented} implemented · ${i.changesOpen} open · ${i.changesAssessedPct}% impact-assessed`,
      i.changesTotal === 0 || i.changesAssessedPct < 100 ? WARN : OK,
    );
    metric(
      "Stage 2 rehearsal (9.2)",
      !i.mockAuditStarted
        ? "not started"
        : `${i.mockAuditOverall}% mock readiness · ${i.mockAuditAnswered}/${i.mockAuditTotal} rated · ${i.mockAuditGaps} gap(s)`,
      !i.mockAuditStarted || i.mockAuditGaps > 0 || i.mockAuditOverall < 80
        ? WARN
        : OK,
    );
    metric(
      "SoA version history (7.5)",
      i.soaSnapshots === 0
        ? "no snapshots captured"
        : `${i.soaSnapshots} version(s) · latest ${i.soaSnapshotLatest}`,
      i.soaSnapshots === 0 ? WARN : OK,
    );
    metric(
      "ISMS scope statement (4.3)",
      !i.scopeStatementPresent
        ? "not documented"
        : i.scopeStatementApproved
          ? "documented & approved"
          : "documented (draft)",
      i.scopeStatementPresent && i.scopeStatementApproved ? OK : WARN,
    );
    metric(
      "ISMS Manual (7.5)",
      i.ismsManualReady
        ? "assemblable from ISMS data"
        : "needs scope + an approved policy",
      i.ismsManualReady ? OK : WARN,
    );
    metric(
      "Roles & responsibilities (5.3)",
      i.rolesActive === 0
        ? "no roles assigned"
        : `${i.rolesAssigned}/${i.rolesActive} assigned (${i.rolesAssignedPct}%) · mandatory 5.3 a/b ${
            (i.rolesConformanceAssigned ? 1 : 0) +
            (i.rolesPerformanceAssigned ? 1 : 0)
          }/2 · ${i.rolesOverdueReviews} review(s) overdue`,
      i.rolesActive === 0 ||
        !i.rolesMandatoryCovered ||
        i.rolesUnassigned > 0 ||
        i.rolesOverdueReviews > 0
        ? WARN
        : OK,
    );
    metric(
      "ISMS policies (5.2 / 5.1)",
      `${i.policiesInPlace}/${i.policiesTotal} in place (${i.policiesCoverage}%) · ${i.policiesApproved} approved · ${i.policiesReviewOverdue} review(s) overdue`,
      i.policiesReviewOverdue > 0
        ? WARN
        : i.policiesCoverage >= 80
          ? OK
          : i.policiesCoverage >= 50
            ? WARN
            : BAD,
    );
    metric(
      "Remediation backlog",
      i.remediationTotal === 0
        ? "no open tasks"
        : `${i.remediationDone}/${i.remediationTotal} done (${i.remediationDonePct}%) · ${i.remediationOpen} open · ${i.remediationOverdue} overdue`,
      i.remediationOverdue > 0 ? WARN : OK,
    );
    metric(
      "Stage 1 readiness",
      `${i.stage1Passed}/${i.stage1Total} gates${i.stage1Ready ? " · ready" : ""}`,
      i.stage1Ready ? OK : BAD,
    );
    metric(
      "Stage 2 readiness",
      `${i.stage2Passed}/${i.stage2Total} gates${i.stage2Ready ? " · ready" : ""}`,
      i.stage2Ready ? OK : BAD,
    );
    metric(
      "Internal audits",
      `${i.auditsClosed} closed · ${i.auditsOpen} open · ${i.openFindings} open finding(s)`,
    );
    metric(
      "Management reviews",
      `${i.reviewsHeld} held · ${i.openReviewActions} open action(s)`,
    );
    metric(
      "Continual improvement (10.1)",
      i.improvementTotal === 0
        ? "no opportunities logged"
        : `${i.improvementImplemented}/${i.improvementTotal} implemented (${i.improvementImplementedPct}%) · ${i.improvementOpen} open · ${i.improvementOverdue} overdue`,
      i.improvementOverdue > 0 ? WARN : i.improvementTotal === 0 ? NAVY : OK,
    );
    metric(
      "Nonconformities (10.2)",
      `${i.openNonconformities} open · ${i.openMajorNonconformities} major/high`,
      i.openMajorNonconformities > 0
        ? BAD
        : i.openNonconformities > 0
          ? WARN
          : OK,
    );
    metric(
      "Certification",
      `${i.certStage}${i.certBody ? ` · ${i.certBody}` : ""}${i.certNumber ? ` · ${i.certNumber}` : ""}`,
      i.certStage === "certified" || i.certStage === "surveillance" ? OK : NAVY,
    );
    if (i.expiresAt || i.nextAuditDate) {
      metric(
        "Certificate dates",
        `${i.nextAuditDate ? `next audit ${i.nextAuditDate}` : ""}${i.nextAuditDate && i.expiresAt ? " · " : ""}${i.expiresAt ? `expires ${i.expiresAt}` : ""}`,
      );
    }
    metric(
      "Recurring obligations",
      `${i.obligationsOverdue} overdue · ${i.obligationsDue} due`,
      i.obligationsOverdue > 0 ? BAD : i.obligationsDue > 0 ? WARN : INK,
    );
    for (const t of i.byTheme) {
      const pct =
        t.applicable === 0
          ? 0
          : Math.round((t.implemented / t.applicable) * 100);
      barRow(
        `Annex A · ${t.label}`,
        pct,
        `${t.implemented}/${t.applicable} implemented`,
      );
    }
  }

  // ── Activity trail (omitted on public packs) ──
  if (p.activity.length > 0 || (p.scope.from ?? p.scope.to)) {
    section("Recent activity trail");
    if (p.activity.length === 0) note("No recorded activity in range.");
    for (const a of p.activity) {
      ensure(13);
      draw(a.at, M + 2, y - 9, 8, MUTED, false);
      draw(
        `${a.action}${a.target ? ` - ${a.target}` : ""}`,
        M + 90,
        y - 9,
        8,
        INK,
        false,
      );
      y -= 13;
    }
  }

  // ── Footer on every page (page numbers + disclaimer) ──
  const N = pages.length;
  pages.forEach((pg, i) => {
    pg.drawLine({
      start: { x: M, y: M + 22 },
      end: { x: W - M, y: M + 22 },
      color: HAIR,
      thickness: 0.6,
    });
    pg.drawText(winAnsi(clean("Dataspace GovernanceOps AI  ·  Confidential")), {
      x: M,
      y: M + 11,
      size: 8,
      font,
      color: MUTED,
    });
    const pn = `Page ${i + 1} of ${N}`;
    pg.drawText(winAnsi(pn), {
      x: W - M - font.widthOfTextAtSize(winAnsi(pn), 8),
      y: M + 11,
      size: 8,
      font,
      color: MUTED,
    });
  });
  // Disclaimer centred just above the last page's footer.
  page = pages[N - 1];
  drawC(
    "Awareness & readiness tooling, not legal advice.",
    cxc,
    M + 32,
    8,
    MUTED,
    false,
  );

  return pdf.save();
}
