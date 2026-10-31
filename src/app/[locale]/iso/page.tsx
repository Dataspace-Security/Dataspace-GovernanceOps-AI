import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { getIsoWorkspace } from "@/lib/iso/queries";
import { Section, Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { BAND_LABEL } from "@/lib/iso/readiness";
import {
  ShieldCheck,
  Route,
  FileText,
  ClipboardCheck,
  Award,
  Download,
  AlertTriangle,
  ChevronRight,
  Check,
  Circle,
  CalendarClock,
  Paperclip,
  Goal,
  Activity,
  GraduationCap,
  Megaphone,
  Lightbulb,
  CircleCheck,
} from "lucide-react";

export const dynamic = "force-dynamic";

type Tone = "ok" | "risk" | "bad";

const pctTone = (p: number): Tone =>
  p >= 80 ? "ok" : p >= 50 ? "risk" : "bad";
const TONE_TEXT: Record<Tone, string> = {
  ok: "text-success",
  risk: "text-warning",
  bad: "text-danger",
};
const TONE_BAR: Record<Tone, string> = {
  ok: "bg-success",
  risk: "bg-warning",
  bad: "bg-danger",
};
const bandArcHex = (band: string): string =>
  band === "ready" ? "#34d399" : band === "not_ready" ? "#ff8585" : "#fbbf24";
const pctOf = (n: number, d: number): number =>
  d <= 0 ? 0 : Math.round((n / d) * 100);

export default async function IsoWorkspacePage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          ISO/IEC 27001:2022 Workspace
        </h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">
          The international ISMS standard as a standalone product — 93 Annex A
          controls, a Statement of Applicability, risk treatment and a Stage 1 →
          Stage 2 → certification lifecycle. Add it to your plan to begin.
        </p>
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const w = await getIsoWorkspace(orgId);
  const fc = w.forecast;

  // ── Core KPIs ──
  const kpis = [
    { label: "SoA completeness", pct: w.soa.completenessPct },
    { label: "Controls implemented", pct: w.soa.implementedPct },
    { label: "Clause conformance", pct: w.clausePct },
    { label: "Risk coverage", pct: w.risk.coveragePct ?? 0 },
  ];

  // ── Annex A donut (of applicable controls) ──
  const DONUT_C = 251.33; // 2πr, r=40
  const justFrac = Math.min(1, w.soa.completenessPct / 100);
  const implFrac = Math.min(1, w.soa.implementedPct / 100);

  // ── Certification journey (node centres at 16.67 / 50 / 83.33%) ──
  const certified = w.certStage === "certified";
  const currentIndex = certified
    ? 3
    : w.readiness.stage2.ready
      ? 2
      : w.readiness.stage1.ready
        ? 1
        : 0;
  const curR =
    (currentIndex === 0
      ? w.readiness.stage1.pct
      : currentIndex === 1
        ? w.readiness.stage2.pct
        : w.readiness.overall) / 100;
  const fillX = certified
    ? 83.33
    : Math.min(83.33, 16.67 + currentIndex * 33.33 + curR * 33.33);
  const journey = [
    {
      icon: FileText,
      label: "Stage 1 · documentation",
      sub: w.readiness.stage1.ready
        ? "Ready"
        : `~${fc.stage1Days} days · ${w.readiness.stage1.pct}% ready`,
    },
    {
      icon: ClipboardCheck,
      label: "Stage 2 · audit",
      sub: w.readiness.stage2.ready
        ? "Ready"
        : `~${fc.stage2Days} days · ${w.readiness.stage2.pct}% ready`,
    },
    {
      icon: Award,
      label: "Certified",
      sub: certified ? "Achieved" : `~${fc.certDays} days`,
    },
  ];

  // ── ISMS operations (clauses 7–10) ──
  const ops = [
    {
      icon: Paperclip,
      title: "Evidence health",
      href: "/iso/evidence",
      value: `${w.evidence.coveragePct}%`,
      tone:
        w.evidence.stale > 0
          ? ("risk" as Tone)
          : pctTone(w.evidence.coveragePct),
    },
    {
      icon: Goal,
      title: "Objectives",
      href: "/iso/objectives",
      value: String(w.objectives.active),
      tone: (!w.objectives.hasMeasurable || w.objectives.overdue > 0
        ? "risk"
        : "ok") as Tone,
    },
    {
      icon: Activity,
      title: "Monitoring",
      href: "/iso/monitoring",
      value: String(w.monitoring.active),
      tone: (!w.monitoring.performed || w.monitoring.overdue > 0
        ? "risk"
        : "ok") as Tone,
    },
    {
      icon: GraduationCap,
      title: "Competence",
      href: "/iso/competence",
      value: `${w.competence.met}/${w.competence.total}`,
      tone: (!w.competence.defined ||
      w.competence.gaps > 0 ||
      !w.competence.hasEvidence
        ? "risk"
        : "ok") as Tone,
    },
    {
      icon: Megaphone,
      title: "Communication",
      href: "/iso/communication",
      value: String(w.communication.active),
      tone: (!w.communication.hasPlan || w.communication.overdue > 0
        ? "risk"
        : "ok") as Tone,
    },
    {
      icon: Lightbulb,
      title: "Awareness",
      href: "/iso/awareness",
      value: `${w.awareness.avgCompletionPct}%`,
      tone: (!w.awareness.hasProgramme ||
      !w.awareness.coversAllTopics ||
      w.awareness.overdue > 0
        ? "risk"
        : "ok") as Tone,
    },
  ];

  // ── Needs attention (live gap signals, severity-ranked) ──
  type Need = {
    tone: "bad" | "risk";
    title: string;
    sub: string;
    href: string;
  };
  const needs: Need[] = [];
  if (w.clausePct < 90)
    needs.push({
      tone: w.clausePct === 0 ? "bad" : "risk",
      title:
        w.clausePct === 0
          ? "Clause conformance not started"
          : "Clause conformance incomplete",
      sub: `${w.clausePct}% across clauses 4–10`,
      href: "/iso/assessment",
    });
  if (w.soa.implementedPct < 50)
    needs.push({
      tone: w.soa.implementedPct < 10 ? "bad" : "risk",
      title: "Controls barely implemented",
      sub: `${w.soa.implemented} of ${w.soa.applicable} controls`,
      href: "/iso/soa",
    });
  if (w.soa.completenessPct < 100)
    needs.push({
      tone: "risk",
      title: "Statement of Applicability incomplete",
      sub: `${w.soa.applicable - w.soa.justified} controls remaining`,
      href: "/iso/soa",
    });
  if (w.soa.unjustifiedExclusions > 0)
    needs.push({
      tone: "risk",
      title: `${w.soa.unjustifiedExclusions} exclusion${w.soa.unjustifiedExclusions === 1 ? "" : "s"} need justification`,
      sub: "ISO requires a justification per excluded control",
      href: "/iso/soa",
    });
  if (w.openNonconformities > 0)
    needs.push({
      tone: "bad",
      title: "Open nonconformities",
      sub: `${w.openNonconformities} corrective action${w.openNonconformities === 1 ? "" : "s"} open`,
      href: "/iso/capa",
    });
  if (w.evidence.stale > 0)
    needs.push({
      tone: "risk",
      title: "Stale evidence",
      sub: `${w.evidence.stale} control${w.evidence.stale === 1 ? "" : "s"} need review`,
      href: "/iso/evidence",
    });
  {
    const uneved = w.evidence.applicable - w.evidence.withEvidence;
    if (uneved > 0)
      needs.push({
        tone: "risk",
        title: "Evidence gaps",
        sub: `${uneved} control${uneved === 1 ? "" : "s"} unevidenced`,
        href: "/iso/evidence",
      });
  }
  const topNeeds = needs
    .sort((a, b) => (a.tone === "bad" ? 0 : 1) - (b.tone === "bad" ? 0 : 1))
    .slice(0, 5);

  // ── Program setup (the 9 ISMS modules) ──
  const setup = [
    { href: "/iso/scope", title: "ISMS scope", done: w.scopeSet },
    {
      href: "/iso/assessment",
      title: "Clause conformance",
      done: w.clausePct >= 90,
    },
    { href: "/iso/risks", title: "Risk register", done: w.risk.total > 0 },
    {
      href: "/iso/soa",
      title: "Statement of Applicability",
      done: w.soa.completenessPct >= 100,
    },
    {
      href: "/iso/internal-audit",
      title: "Internal audit program",
      done: w.internalAuditDone,
    },
    {
      href: "/iso/management-review",
      title: "Management review",
      done: w.managementReviewDone,
    },
    {
      href: "/iso/capa",
      title: "Nonconformities & CAPA",
      done: w.openNonconformities === 0,
    },
    {
      href: "/iso/obligations",
      title: "Obligations & calendar",
      done: w.obligationsConfigured,
    },
    {
      href: "/iso/certification",
      title: "Certification",
      done: certified,
    },
  ];
  const setupDone = setup.filter((s) => s.done).length;

  // ── Upcoming milestones (from the real forecast) ──
  type Mile = { label: string; val: string; overdue?: boolean };
  const milestones: Mile[] = [];
  if (!certified) {
    if (!w.readiness.stage1.ready)
      milestones.push({ label: "Stage 1 audit", val: `~${fc.stage1Days} d` });
    else if (!w.readiness.stage2.ready)
      milestones.push({ label: "Stage 2 audit", val: `~${fc.stage2Days} d` });
  }
  if (w.evidence.stale > 0)
    milestones.push({
      label: "Evidence review",
      val: "overdue",
      overdue: true,
    });
  milestones.push({
    label: "Certification",
    val: certified ? "Achieved" : `~${fc.certDays} d`,
  });

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      {/* ── Command-center hero ── */}
      <div className="ac-reveal bg-band border-band-border rounded-card mb-5 border">
        <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
          <svg
            viewBox="0 0 100 100"
            width="104"
            height="104"
            className="shrink-0"
          >
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke="rgba(255,255,255,.14)"
              strokeWidth="9"
            />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke={bandArcHex(w.readiness.band)}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${(w.readiness.overall / 100) * 276.46} 276.46`}
              transform="rotate(-90 50 50)"
            />
            <text
              x="50"
              y="49"
              textAnchor="middle"
              fill="#eeedfe"
              fontSize="22"
              fontWeight="700"
            >
              {w.readiness.overall}%
            </text>
            <text
              x="50"
              y="64"
              textAnchor="middle"
              fill="#afa9ec"
              fontSize="8"
              letterSpacing="1.5"
            >
              READY
            </text>
          </svg>

          <div className="min-w-0 flex-1">
            <p className="text-band-muted flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
              <ShieldCheck className="h-4 w-4" /> Information Security
              Management System
            </p>
            <h1 className="text-band-foreground mt-1 text-[1.75rem] leading-tight font-bold tracking-tight">
              ISO/IEC 27001:2022
            </h1>
            <p className="text-band-muted mt-1 text-sm">
              {w.nextStep
                ? `Next: ${w.nextStep}`
                : "Certified — maintain surveillance & continual improvement."}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3a1f2b] px-2.5 py-1 text-xs font-semibold text-[#ff9d9d]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff8585]" />
                {BAND_LABEL[w.readiness.band]}
              </span>
              <span className="bg-band-pill text-band-pill-foreground rounded-full px-2.5 py-1 text-xs">
                {w.readiness.stage1.ready
                  ? "Stage 1 ready"
                  : `Stage 1 · ~${fc.stage1Days} days`}
              </span>
              <span className="bg-band-pill text-band-pill-foreground rounded-full px-2.5 py-1 text-xs">
                {certified ? "Certified" : `Certified · ~${fc.certDays} days`}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2 max-sm:w-full">
            <a href="/api/iso/report" target="_blank" rel="noopener noreferrer">
              <Button size="sm" className="w-full justify-start">
                <Download className="mr-1.5 h-4 w-4" /> Readiness report
              </Button>
            </a>
            <a
              href="/api/audit-pack.zip?framework=iso_27001"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button
                size="sm"
                variant="secondary"
                style={{ color: "var(--band-foreground)" }}
                className="w-full justify-start border-white/25 bg-white/10 hover:bg-white/20"
              >
                <Download className="mr-1.5 h-4 w-4" /> Audit pack
              </Button>
            </a>
            <a
              href="/api/iso/workbook.xlsx"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button
                size="sm"
                variant="secondary"
                style={{ color: "var(--band-foreground)" }}
                className="w-full justify-start border-white/25 bg-white/10 hover:bg-white/20"
              >
                <Download className="mr-1.5 h-4 w-4" /> ISMS workbook
              </Button>
            </a>
          </div>
        </div>

        {/* Certification journey track */}
        <div className="border-band-border border-t px-6 pt-4 pb-6">
          <p className="text-band-muted mb-4 flex items-center gap-2 text-xs font-bold tracking-wide uppercase">
            <Route className="h-4 w-4" /> Certification journey
          </p>
          <div className="relative flex items-start">
            <div
              className="absolute top-3.5 h-[3px] rounded-full bg-white/15"
              style={{ left: "16.67%", right: "16.67%" }}
            />
            <div
              className="bg-primary absolute top-3.5 h-[3px] rounded-full"
              style={{
                left: "16.67%",
                width: `${Math.max(0, fillX - 16.67)}%`,
              }}
            />
            {journey.map((n, i) => {
              const done = certified || i < currentIndex;
              const active = !certified && i === currentIndex;
              const Icon = done ? Check : n.icon;
              return (
                <div key={n.label} className="relative flex-1 text-center">
                  <span
                    className="mx-auto flex h-7 w-7 items-center justify-center rounded-full text-[13px]"
                    style={
                      done
                        ? { background: "#34d399", color: "#06281d" }
                        : active
                          ? { background: "var(--primary)", color: "#fff" }
                          : {
                              background: "var(--band)",
                              border: "2px solid rgba(255,255,255,.28)",
                              color: "#afa9ec",
                            }
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="text-band-foreground mt-1.5 text-xs font-medium">
                    {n.label}
                  </div>
                  <div className="text-band-muted mt-0.5 text-[11px]">
                    {n.sub}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── KPI strip ── */}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const tone = pctTone(k.pct);
          return (
            <div
              key={k.label}
              className="rounded-card border-border bg-card border p-4 shadow-sm"
            >
              <div className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
                {k.label}
              </div>
              <div
                className={`mt-1 text-[1.7rem] leading-none font-bold tabular-nums ${TONE_TEXT[tone]}`}
              >
                {k.pct}%
              </div>
              <div className="bg-surface-muted mt-3 h-1.5 overflow-hidden rounded-full">
                <div
                  className={`h-full rounded-full ${TONE_BAR[tone]}`}
                  style={{ width: `${Math.max(2, k.pct)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Body: main + rail ── */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* MAIN */}
        <div className="flex flex-col gap-5">
          {/* Annex A control posture */}
          <div className="rounded-card border-border bg-card border p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold">Annex A control posture</h2>
              <span className="bg-accent text-accent-foreground rounded-full px-2.5 py-1 text-xs font-semibold">
                93 controls
              </span>
            </div>
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <svg
                viewBox="0 0 100 100"
                width="104"
                height="104"
                className="shrink-0"
              >
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="var(--surface-muted)"
                  strokeWidth="12"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="var(--warning)"
                  strokeWidth="12"
                  strokeDasharray={`${justFrac * DONUT_C} ${DONUT_C}`}
                  transform="rotate(-90 50 50)"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="var(--success)"
                  strokeWidth="12"
                  strokeDasharray={`${implFrac * DONUT_C} ${DONUT_C}`}
                  transform="rotate(-90 50 50)"
                />
                <text
                  x="50"
                  y="47"
                  textAnchor="middle"
                  className="fill-foreground"
                  fontSize="17"
                  fontWeight="700"
                >
                  {w.soa.completenessPct}%
                </text>
                <text
                  x="50"
                  y="61"
                  textAnchor="middle"
                  className="fill-[var(--text-tertiary)]"
                  fontSize="8"
                >
                  in SoA
                </text>
              </svg>
              <div className="flex w-full flex-1 flex-col gap-2.5">
                {w.soa.byTheme.map((t) => {
                  const greenW = pctOf(t.implemented, t.applicable);
                  const amberW = pctOf(
                    Math.max(0, t.justified - t.implemented),
                    t.applicable,
                  );
                  return (
                    <div key={t.theme}>
                      <div className="mb-1 flex justify-between text-[12px]">
                        <span className="font-medium">{t.label}</span>
                        <span className="text-muted-foreground tabular-nums">
                          {t.justified} / {t.applicable}
                        </span>
                      </div>
                      <div className="bg-surface-muted flex h-[7px] overflow-hidden rounded-full">
                        <div
                          className="bg-success h-full"
                          style={{ width: `${greenW}%` }}
                        />
                        <div
                          className="bg-warning h-full"
                          style={{ width: `${amberW}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="border-border text-muted-foreground mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5">
                <span className="bg-success h-2.5 w-2.5 rounded-sm" />
                Implemented
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="bg-warning h-2.5 w-2.5 rounded-sm" />
                In SoA, in progress
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="bg-surface-muted border-border h-2.5 w-2.5 rounded-sm border" />
                Not yet scoped
              </span>
            </div>
          </div>

          {/* ISMS operations */}
          <div className="rounded-card border-border bg-card border p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold">
              ISMS operations · clauses 7–10
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {ops.map((o) => {
                const Icon = o.icon;
                return (
                  <Link
                    key={o.title}
                    href={o.href}
                    className="rounded-card border-border hover:bg-surface-muted/60 block border p-3 transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="bg-accent text-primary grid h-8 w-8 place-items-center rounded-lg">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span
                        className={`h-2 w-2 rounded-full ${TONE_BAR[o.tone]}`}
                      />
                    </div>
                    <div className="mt-2.5 text-lg font-bold tabular-nums">
                      {o.value}
                    </div>
                    <div className="text-text-tertiary text-[11px]">
                      {o.title}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* RAIL */}
        <div className="flex flex-col gap-5">
          {/* Needs attention */}
          <div className="rounded-card border-border bg-card border p-5 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
              <AlertTriangle className="text-danger h-4 w-4" /> Needs attention
            </h2>
            {topNeeds.length === 0 ? (
              <p className="text-muted-foreground flex items-center gap-2 text-sm">
                <CircleCheck className="text-success h-4 w-4" /> No blocking
                gaps — keep the evidence fresh.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {topNeeds.map((n) => (
                  <Link
                    key={n.title}
                    href={n.href}
                    className="group flex items-start gap-2.5"
                  >
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.tone === "bad" ? "bg-danger" : "bg-warning"}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium">
                        {n.title}
                      </span>
                      <span className="text-text-tertiary block text-[11px]">
                        {n.sub}
                      </span>
                    </span>
                    <ChevronRight className="text-text-tertiary group-hover:text-foreground mt-0.5 h-4 w-4 shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Program setup */}
          <div className="rounded-card border-border bg-card border p-5 shadow-sm">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-base font-bold">Program setup</h2>
              <span className="text-muted-foreground text-xs tabular-nums">
                {setupDone} / {setup.length}
              </span>
            </div>
            <div className="bg-surface-muted mb-3 h-1.5 overflow-hidden rounded-full">
              <div
                className="bg-primary h-full rounded-full"
                style={{ width: `${pctOf(setupDone, setup.length)}%` }}
              />
            </div>
            <div className="flex flex-col gap-2">
              {setup.map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  className="hover:text-foreground flex items-center gap-2.5 text-[13px]"
                >
                  {s.done ? (
                    <CircleCheck className="text-success h-4 w-4 shrink-0" />
                  ) : (
                    <Circle className="text-text-tertiary h-4 w-4 shrink-0" />
                  )}
                  <span className={s.done ? "text-muted-foreground" : ""}>
                    {s.title}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {/* Upcoming milestones */}
          <div className="rounded-card border-border bg-card border p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold">Upcoming milestones</h2>
            <div className="flex flex-col gap-2.5">
              {milestones.slice(0, 4).map((m) => (
                <div
                  key={m.label}
                  className="flex items-center gap-2.5 text-sm"
                >
                  <CalendarClock className="text-primary h-4 w-4 shrink-0" />
                  <span className="flex-1">{m.label}</span>
                  <span
                    className={`tabular-nums ${m.overdue ? "text-warning font-semibold" : "text-muted-foreground"}`}
                  >
                    {m.val}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
