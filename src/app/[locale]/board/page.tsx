import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import {
  Presentation,
  AlertTriangle,
  Radio,
  FileText,
  Building2,
} from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getOrgBoardSummary } from "@/lib/compliance/board";
import { getDashboardData } from "@/lib/compliance/dashboard";
import { getTrustScoreForOrg } from "@/lib/program/trust-score";
import {
  Badge,
  Card,
  FrameworkProgressBar,
  JourneyStepper,
  KPICard,
  PageHeader,
  Section,
  StatTrend,
} from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";

export const dynamic = "force-dynamic";

const RATING_VARIANT = {
  high: "danger",
  med: "warning",
  low: "neutral",
} as const;

export default async function BoardPage() {
  const user = await requireRole("ADMIN");
  if (!user.orgId) redirect(`/${await getLocale()}/dashboard`);
  const entitled = await hasPlanFeature(user.orgId, "monitoring");
  if (!entitled) {
    return (
      <FeatureUpsell
        isAdmin={true}
        title="Executive Board Portal"
        description="A CXO-ready view of org-wide compliance — overall score & trend, top risks, regulatory exposure and per-framework scorecards, with a one-click board report PDF."
        upgradeTo={upgradePlanFor("monitoring")}
      />
    );
  }

  const [b, dash, trust, pendingPolicies] = await Promise.all([
    getOrgBoardSummary(user.orgId),
    getDashboardData(user.orgId),
    getTrustScoreForOrg(user.orgId),
    prisma.approvalRequest.count({
      where: {
        targetType: "policy",
        status: "pending",
        workflow: { orgId: user.orgId },
      },
    }),
  ]);

  return (
    <Section>
      <PageHeader
        eyebrow="Executive"
        icon={<Presentation className="h-3.5 w-3.5" />}
        title="Executive Board Portal"
        subtitle={`${b.company} · board-ready compliance posture across all frameworks.`}
        actions={
          <a
            href="/api/compliance/board.pdf"
            className="rounded-btn bg-primary text-primary-foreground hover:bg-primary-hover inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold"
          >
            <FileText className="h-4 w-4" /> Board Report PDF
          </a>
        }
      />

      {!b.hasData ? (
        <Card className="mt-8 text-center">
          <p className="text-muted-foreground">
            No assessment yet — run one to populate the board view.
          </p>
        </Card>
      ) : (
        <>
          {/* Board Attention Required — exposure, not controls */}
          <Card className="border-warning/40 bg-warning/5 mt-6">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
              <p className="flex items-center gap-2 text-sm font-bold">
                <AlertTriangle className="text-warning h-4 w-4" /> Board
                attention required
              </p>
              {[
                { label: "High risks", value: dash.kpis.highRisk },
                {
                  label: "Regulatory updates",
                  value: b.regulatory.newSinceLastAssessment,
                },
                { label: "Policies awaiting approval", value: pendingPolicies },
                { label: "Trust Score", value: trust.score },
              ].map((m) => (
                <div key={m.label} className="flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold tabular-nums">
                    {m.value}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {m.label}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Hero KPIs */}
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard
              label="Overall readiness"
              value={`${b.readiness}%`}
              variant="primary"
            />
            <KPICard label="Maturity" value={b.maturityLabel.split(" · ")[0]} />
            <KPICard
              label="Open-gap controls"
              value={b.statusMix.notImplemented + b.statusMix.partial}
              variant="warning"
            />
            <KPICard
              label="Regulatory exposure"
              value={`${b.regulatory.impactedControls} controls`}
              variant={b.regulatory.impactedControls > 0 ? "danger" : "success"}
            />
          </div>

          {/* 2×2 grid */}
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <Card>
              <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                Readiness trend
              </p>
              <div className="mt-3">
                <StatTrend
                  data={b.trend}
                  emptyHint="Run another assessment to see the board trend."
                />
              </div>
            </Card>

            <Card>
              <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                Framework scorecards
              </p>
              <div className="mt-3 space-y-3">
                {b.frameworks.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    No scores yet.
                  </p>
                ) : (
                  b.frameworks.map((f) => (
                    <FrameworkProgressBar
                      key={f.key}
                      framework={f.name}
                      score={f.score}
                    />
                  ))
                )}
              </div>
            </Card>

            <Card>
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
                <AlertTriangle className="h-3.5 w-3.5" /> Top risks
              </p>
              {b.topRisks.length === 0 ? (
                <p className="text-muted-foreground mt-3 text-sm">
                  None open. 🎉
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {b.topRisks.map((r, i) => (
                    <li
                      key={`${r.control}-${i}`}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="min-w-0 truncate">
                        {r.control}
                        {r.penalty ? (
                          <span className="text-muted-foreground">
                            {" "}
                            · {r.penalty}
                          </span>
                        ) : null}
                      </span>
                      <Badge variant={RATING_VARIANT[r.rating]}>
                        {r.rating.toUpperCase()}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
                <Radio className="h-3.5 w-3.5" /> Regulatory exposure
              </p>
              <p className="mt-3 text-3xl font-extrabold">
                {b.regulatory.impactedControls}
              </p>
              <p className="text-muted-foreground text-sm">
                controls impacted by current regulator updates
                {b.regulatory.newSinceLastAssessment > 0
                  ? ` · ${b.regulatory.newSinceLastAssessment} new since last assessment`
                  : ""}
                .
              </p>
            </Card>

            {b.franchiseOversight && (
              <Card>
                <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
                  <Building2 className="h-3.5 w-3.5" /> Franchise oversight
                </p>
                <p className="mt-3 text-3xl font-extrabold">
                  {b.franchiseOversight.entities}
                </p>
                <p className="text-muted-foreground text-sm">
                  franchise entit
                  {b.franchiseOversight.entities === 1 ? "y" : "ies"} overseen
                  {b.franchiseOversight.atRisk > 0
                    ? ` · ${b.franchiseOversight.atRisk} at risk`
                    : ""}
                  . {b.franchiseOversight.reason}.
                </p>
                <Badge
                  variant={
                    b.franchiseOversight.status === "ok"
                      ? "success"
                      : b.franchiseOversight.status === "attention"
                        ? "warning"
                        : "danger"
                  }
                  className="mt-3"
                >
                  {b.franchiseOversight.status === "ok"
                    ? "In good standing"
                    : b.franchiseOversight.status === "attention"
                      ? "Needs attention"
                      : "Critical"}
                </Badge>
              </Card>
            )}
          </div>

          {/* Journey */}
          <Card className="mt-5">
            <p className="text-muted-foreground mb-3 text-xs font-bold tracking-wide uppercase">
              Compliance journey
            </p>
            <JourneyStepper steps={b.journey} />
          </Card>
        </>
      )}
    </Section>
  );
}
