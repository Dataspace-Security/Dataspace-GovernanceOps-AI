import { getTranslations } from "next-intl/server";
import {
  TrendingUp,
  ArrowRight,
  ShieldCheck,
  ClipboardCheck,
  Radio,
  Sparkles,
  FileWarning,
  CheckCircle2,
  Building2,
  AlertTriangle,
  FileText,
  Inbox,
  Trash2,
  Download,
} from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPlanFeature } from "@/lib/billing";
import { getRegWatchAlert } from "@/lib/compliance/regwatch";
import { getDashboardData, getActivityFeed } from "@/lib/compliance/dashboard";
import { normalizeFramework } from "@/lib/frameworks";
import { getTodaysPriorities, getProgramHealth } from "@/lib/program/queries";
import { getGroupEstate } from "@/lib/group/estate";
import {
  getTrustScoreForOrg,
  getReadinessForecast,
  getBenchmarkComparison,
} from "@/lib/program/trust-score";
import {
  Badge,
  Button,
  Card,
  Section,
  StatusChip,
  HeatMap,
  JourneyStepper,
} from "@/components/ui";
import { RailLayout, GaugeRing, Sparkline } from "@/components/ui-kit";
import { CountUp } from "@/components/CountUp";
import { Link } from "@/i18n/navigation";

export const dynamic = "force-dynamic";

const MATURITY_LABEL: Record<string, string> = {
  L1_ad_hoc: "L1 · Ad hoc",
  L2_developing: "L2 · Developing",
  L3_managed: "L3 · Managed",
  L4_measured: "L4 · Measured",
  L5_optimized: "L5 · Optimized",
};

// Action-item icon + tone by priority kind (Vanta-style severity glyphs).
const KIND_META: Record<string, { Icon: typeof FileText; cls: string }> = {
  incident: { Icon: AlertTriangle, cls: "bg-danger/15 text-danger" },
  dpa: { Icon: FileText, cls: "bg-warning/15 text-warning" },
  consent: { Icon: ClipboardCheck, cls: "bg-warning/15 text-warning" },
  dsr: { Icon: Inbox, cls: "bg-warning/15 text-warning" },
  retention: { Icon: Trash2, cls: "bg-warning/15 text-warning" },
  sdf: { Icon: AlertTriangle, cls: "bg-danger/15 text-danger" },
  regulatory: { Icon: Radio, cls: "bg-warning/15 text-warning" },
  approval: { Icon: CheckCircle2, cls: "bg-accent text-primary" },
  assessment: { Icon: ClipboardCheck, cls: "bg-accent text-primary" },
};
const kindMeta = (kind: string) =>
  KIND_META[kind] ?? { Icon: ClipboardCheck, cls: "bg-accent text-primary" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ framework?: string }>;
}) {
  const t = await getTranslations("Dashboard");
  const framework = normalizeFramework((await searchParams).framework);
  const user = await requireUser();

  // Mission Control is the DPDP/core workspace home — its primary assessment
  // context is the latest DPDP assessment, never a standalone (SEBI) one.
  const latestAssessment = user.orgId
    ? await prisma.assessment.findFirst({
        where: { orgId: user.orgId, frameworkIds: { has: "dpdp" } },
        orderBy: { createdAt: "desc" },
        include: { companyProfile: { select: { name: true } } },
      })
    : null;

  // Today's Priorities — merged, one-click actions across the program.
  const priorities = user.orgId ? await getTodaysPriorities(user.orgId, 5) : [];

  // Trust Score (primary KPI), forecast, program health, benchmark.
  const trust =
    user.orgId && latestAssessment
      ? await getTrustScoreForOrg(user.orgId)
      : null;
  const forecast =
    user.orgId && latestAssessment
      ? await getReadinessForecast(user.orgId)
      : null;
  const programHealth =
    user.orgId && latestAssessment ? await getProgramHealth(user.orgId) : null;
  const benchmark =
    user.orgId && latestAssessment
      ? await getBenchmarkComparison(user.orgId)
      : null;

  const assignments = await prisma.taskAssignment.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  // Regulatory Watch alert (Enterprise) — surfaced only when something is impacted.
  let regWatch: {
    impactedControlCount: number;
    newSinceLastAssessment: number;
  } | null = null;
  if (user.orgId && (await hasPlanFeature(user.orgId, "monitoring"))) {
    regWatch = await getRegWatchAlert(user.orgId);
  }

  // Executive dashboard data + AI activity feed.
  const dash = user.orgId
    ? await getDashboardData(user.orgId, framework)
    : null;
  const activity = user.orgId ? await getActivityFeed(user.orgId) : [];
  const groupEstate = user.orgId ? await getGroupEstate(user.orgId) : null;
  const tw = await getTranslations("Workspace");

  const ACTIVITY_ICON = {
    regulatory: Radio,
    readiness: TrendingUp,
    audit: FileWarning,
    remediation: CheckCircle2,
  } as const;

  const score = trust?.score ?? dash?.kpis.readiness ?? 0;
  const dpdpFw =
    dash?.frameworks.find((f) => f.key === "dpdp") ?? dash?.frameworks[0];
  // Single DPDP framework card always shows when assessed — fall back to the
  // assessment readiness when per-framework scores aren't populated.
  const dpdpName = dpdpFw?.name ?? "DPDP Act 2023";
  const dpdpScore =
    dpdpFw?.score ??
    latestAssessment?.readinessScore ??
    dash?.kpis.readiness ??
    0;
  const fwTone = (s: number): "ok" | "risk" | "bad" =>
    s >= 80 ? "ok" : s >= 50 ? "risk" : "bad";
  const fwLabel = (s: number) =>
    s >= 80 ? "Compliant" : s >= 50 ? "At risk" : "Gap";

  return (
    <Section>
      {/* ── Header ─────────────────────────────────────── */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {t("welcome")}
            {user.name ? `, ${user.name.split(" ")[0]}` : ""}
          </h1>
          <p className="text-muted-foreground mt-2">{t("subtitle")}</p>
        </div>
        <span className="border-border bg-card text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold">
          <ShieldCheck
            className="text-primary h-3.5 w-3.5"
            aria-hidden="true"
          />
          DPDP Act 2023
        </span>
      </div>

      {/* ── Critical alert strip (distinct band) ───────── */}
      {programHealth && programHealth.status !== "healthy" && (
        <Link href="/action-center" className="mt-6 block">
          <div
            className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 transition hover:brightness-[0.99] ${
              programHealth.status === "critical"
                ? "border-danger/40 bg-danger/10"
                : "border-warning/40 bg-warning/10"
            }`}
          >
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                programHealth.status === "critical"
                  ? "bg-danger text-white"
                  : "bg-warning text-white"
              }`}
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              {/* Body copy stays neutral (always AA across themes); severity is
                  carried by the band tint, border and icon. Danger keeps its
                  red heading (passes large-bold contrast in every theme). */}
              <p
                className={`font-bold ${
                  programHealth.status === "critical"
                    ? "text-danger"
                    : "text-foreground"
                }`}
              >
                {programHealth.status === "critical"
                  ? "Critical — action required"
                  : "Attention required"}
              </p>
              <p className="text-muted-foreground text-sm">
                {programHealth.reason}
              </p>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1 text-sm font-semibold ${
                programHealth.status === "critical"
                  ? "text-danger"
                  : "text-foreground"
              }`}
            >
              Review now <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        </Link>
      )}

      {latestAssessment && dash ? (
        <>
          {/* ── Posture hero ─────────────────────────────── */}
          <Card className="ac-reveal mt-8">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
              <div className="flex items-center gap-4">
                <GaugeRing
                  pct={score}
                  size={92}
                  label={`Trust Score ${score} out of 100`}
                >
                  <span className="text-2xl font-semibold tabular-nums">
                    <CountUp to={score} />
                    <span className="text-text-tertiary text-sm font-normal">
                      /100
                    </span>
                  </span>
                </GaugeRing>
                <div>
                  <p className="text-text-tertiary text-[10px] font-semibold tracking-wide uppercase">
                    Trust Score
                  </p>
                  <p className="text-[15px] font-semibold">
                    {forecast
                      ? `Forecast ${forecast.forecast} in ${forecast.horizonDays}d`
                      : score >= 80
                        ? "On track for audit"
                        : "In progress"}
                  </p>
                  {benchmark && (
                    <p className="text-text-tertiary mt-0.5 text-[11px]">
                      You {benchmark.score} · Industry avg{" "}
                      {benchmark.industryAvg} · Top 10% {benchmark.top10}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-6">
                <div className="border-border border-l pl-6">
                  <p className="text-lg font-semibold tabular-nums">
                    <CountUp to={dash.kpis.openGaps} />
                  </p>
                  <p className="text-text-tertiary text-[10px] font-semibold tracking-wide uppercase">
                    Open gaps
                  </p>
                </div>
                <div className="border-border border-l pl-6">
                  <p className="text-lg font-semibold tabular-nums">
                    {dash.kpis.timelineDays ? (
                      `${dash.kpis.timelineDays}d`
                    ) : (
                      <span title="No target date set yet">—</span>
                    )}
                  </p>
                  <p className="text-text-tertiary text-[10px] font-semibold tracking-wide uppercase">
                    Days to target
                  </p>
                </div>
              </div>

              {dash.trend.length >= 2 &&
                (() => {
                  const vals = dash.trend.map((p) => p.value);
                  const last = vals[vals.length - 1];
                  const delta = last - vals[0];
                  return (
                    <div className="border-border min-w-[150px] border-l pl-6">
                      <p className="text-text-tertiary mb-1 text-[10px] font-semibold tracking-wide uppercase">
                        Readiness trend
                      </p>
                      <div className="mb-1 flex items-baseline gap-2">
                        <span className="text-lg font-semibold tabular-nums">
                          {last}
                        </span>
                        {delta !== 0 && (
                          <span
                            className={`text-xs font-semibold tabular-nums ${delta > 0 ? "text-success" : "text-danger"}`}
                          >
                            {delta > 0 ? "+" : ""}
                            {delta} pt
                          </span>
                        )}
                      </div>
                      <Sparkline
                        values={vals}
                        width={150}
                        height={32}
                        stroke={delta < 0 ? "var(--danger)" : "var(--primary)"}
                      />
                      <span className="sr-only">
                        {`Readiness ${delta > 0 ? "up" : delta < 0 ? "down" : "flat"} ${Math.abs(delta)} points over the last ${vals.length} readings, now ${last} percent`}
                      </span>
                    </div>
                  );
                })()}

              <div className="ml-auto flex items-center gap-2">
                <Button href="/controls">
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- API PDF download, not a page route */}
                <a
                  href="/api/compliance/readiness-cert"
                  className="rounded-btn border-border hover:bg-surface-muted focus-visible:outline-ring inline-flex items-center gap-1.5 border px-4 py-2 text-sm font-semibold focus-visible:outline-2"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Certificate
                  <span className="sr-only"> (PDF download)</span>
                </a>
              </div>
            </div>
          </Card>

          {/* ── Framework readiness (DPDP only) ──────────── */}
          <p className="text-muted-foreground mt-8 mb-3 text-xs font-bold tracking-wide uppercase">
            Framework · 1
          </p>
          <Link href="/controls" className="block max-w-xl">
            <Card hover className="ac-reveal">
              <div className="flex items-center gap-4">
                <GaugeRing
                  pct={dpdpScore}
                  size={52}
                  label={`${dpdpName} readiness ${dpdpScore} percent`}
                >
                  <span className="text-xs font-semibold tabular-nums">
                    {dpdpScore}%
                  </span>
                </GaugeRing>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{dpdpName}</p>
                  <p className="text-muted-foreground text-sm">
                    {dash.kpis.openGaps} open gaps
                    {latestAssessment
                      ? ` · ${MATURITY_LABEL[latestAssessment.maturityLevel]}`
                      : ""}
                  </p>
                </div>
                <StatusChip tone={fwTone(dpdpScore)}>
                  {fwLabel(dpdpScore)}
                </StatusChip>
                <ArrowRight className="text-muted-foreground h-4 w-4 shrink-0" />
              </div>
            </Card>
          </Link>

          {/* ── Work area: action items + context rail ───── */}
          <RailLayout
            className="mt-8"
            rail={
              <div className="flex flex-col gap-4">
                <Card className="ac-reveal">
                  <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
                    <Sparkles className="h-3.5 w-3.5" /> {tw("aiInsights")}
                  </p>
                  {activity.length === 0 ? (
                    <p className="text-muted-foreground mt-3 text-sm">
                      {tw("noActivity")}
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-1.5">
                      {activity.map((a, i) => {
                        const Icon = ACTIVITY_ICON[a.type];
                        const body = (
                          <span className="flex items-start gap-2.5">
                            <Icon className="text-muted-foreground mt-0.5 h-4 w-4 shrink-0" />
                            <span className="min-w-0 flex-1 text-[13px]">
                              {a.title}
                            </span>
                            <span className="text-text-tertiary shrink-0 text-[11px]">
                              {a.timestamp}
                            </span>
                          </span>
                        );
                        return (
                          <li key={i}>
                            {a.href ? (
                              <Link
                                href={a.href}
                                className="hover:bg-surface-muted -mx-2 block rounded-md px-2 py-1.5"
                              >
                                {body}
                              </Link>
                            ) : (
                              <div className="-mx-2 px-2 py-1.5">{body}</div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Card>

                {regWatch && regWatch.impactedControlCount > 0 && (
                  <Link href="/governance/regulatory" className="block">
                    <Card
                      hover
                      className={
                        regWatch.newSinceLastAssessment > 0
                          ? "border-warning/40 bg-warning/5"
                          : ""
                      }
                    >
                      <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                        Regulatory watch
                      </p>
                      <div className="mt-3 flex items-center gap-3">
                        <span className="bg-accent text-primary grid h-9 w-9 shrink-0 place-items-center rounded-lg">
                          <Radio className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold">
                            {regWatch.impactedControlCount} updates impact your
                            controls
                          </p>
                          <p className="text-muted-foreground text-sm">
                            {regWatch.newSinceLastAssessment > 0
                              ? `${regWatch.newSinceLastAssessment} new since your last assessment`
                              : "Review regulator changes →"}
                          </p>
                        </div>
                      </div>
                    </Card>
                  </Link>
                )}

                {groupEstate && (
                  <Link href="/group" className="block">
                    <Card
                      hover
                      className={
                        groupEstate.status === "critical"
                          ? "border-danger/40 bg-danger/5"
                          : groupEstate.status === "attention"
                            ? "border-warning/40 bg-warning/5"
                            : ""
                      }
                    >
                      <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                        Franchise estate
                      </p>
                      <div className="mt-3 flex items-center gap-3">
                        <span className="bg-accent text-primary grid h-9 w-9 shrink-0 place-items-center rounded-lg">
                          <Building2 className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold">
                            {groupEstate.entities}/{groupEstate.cap} entities
                          </p>
                          <p className="text-muted-foreground text-sm">
                            {groupEstate.reason}
                          </p>
                        </div>
                        <StatusChip
                          tone={
                            groupEstate.status === "ok"
                              ? "ok"
                              : groupEstate.status === "attention"
                                ? "risk"
                                : "bad"
                          }
                        >
                          {groupEstate.status === "ok"
                            ? "On track"
                            : groupEstate.status === "attention"
                              ? `${groupEstate.atRisk} at risk`
                              : "Critical"}
                        </StatusChip>
                      </div>
                    </Card>
                  </Link>
                )}
              </div>
            }
          >
            {/* ── Action items ───────────────────────────── */}
            <Card className="ac-reveal">
              <div className="flex items-center justify-between gap-2">
                <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                  Action items
                  {priorities.length > 0 ? ` · ${priorities.length}` : ""}
                </p>
                {priorities.length > 0 && (
                  <Link
                    href="/action-center"
                    className="text-primary inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                  >
                    View all{" "}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
              {priorities.length === 0 ? (
                <p className="text-muted-foreground mt-3 text-sm">
                  Nothing needs your attention right now.
                </p>
              ) : (
                <ul className="mt-3 space-y-1">
                  {priorities.map((p) => {
                    const { Icon, cls } = kindMeta(p.kind);
                    return (
                      <li key={p.id}>
                        <Link
                          href={p.href}
                          className="hover:bg-surface-muted -mx-2 flex items-center gap-3 rounded-md px-2 py-2.5"
                        >
                          <span
                            className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${cls}`}
                          >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1 text-sm font-medium">
                            {p.label}
                          </span>
                          <ArrowRight className="text-muted-foreground h-4 w-4 shrink-0" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            {/* ── Journey ─────────────────────────────────── */}
            <Card className="ac-reveal">
              <p className="text-muted-foreground mb-3 text-xs font-bold tracking-wide uppercase">
                {tw("journeyTitle")}
              </p>
              <JourneyStepper steps={dash.journey} />
            </Card>

            {/* ── Risk heat map ───────────────────────────── */}
            <Card className="ac-reveal">
              <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                Risk heat map
              </p>
              <div className="mt-3">
                <HeatMap
                  rows={dash.heat.rows}
                  cols={dash.heat.cols}
                  getCell={(r, c) => {
                    const cell = dash.heat.cells[`${r}:${c}`] ?? {
                      tone: "none" as const,
                      count: 0,
                    };
                    return {
                      tone: cell.tone,
                      count: cell.count,
                      title: `Likelihood ${r} · Impact ${c}: ${cell.count}`,
                    };
                  }}
                />
              </div>
            </Card>
          </RailLayout>
        </>
      ) : (
        /* ── Empty state — no assessment yet ─────────────── */
        <Card className="mt-6 flex flex-col items-center text-center">
          <div className="bg-accent text-primary grid h-12 w-12 place-items-center rounded-xl">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold">{t("readinessTitle")}</h2>
          <div className="mt-3">
            <Badge variant="neutral">DPDP · {t("notAssessed")}</Badge>
          </div>
          <p className="text-muted-foreground mt-3 max-w-sm text-sm">
            {t("readinessEmpty")}
          </p>
          <Button href="/compliance" className="mt-6">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            {t("startAssessment")}
          </Button>
        </Card>
      )}

      {/* ── Assigned to you ────────────────────────────── */}
      {assignments.length > 0 && (
        <div className="mt-8">
          <Card>
            <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
              Assigned to you
            </p>
            <ul className="mt-3 space-y-2.5">
              {assignments.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="capitalize">
                    <Badge variant="neutral">{a.kind}</Badge>
                  </span>
                  <span className="text-muted-foreground">
                    {a.dueDate
                      ? `due ${a.dueDate.toISOString().slice(0, 10)}`
                      : "no due date"}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </Section>
  );
}
