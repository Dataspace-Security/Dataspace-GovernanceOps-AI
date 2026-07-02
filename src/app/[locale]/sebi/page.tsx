import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import {
  Section,
  Card,
  KPICard,
  Progress,
  StatusChip,
  Button,
  PageHeader,
} from "@/components/ui";
import { ShieldCheck } from "lucide-react";
import { SEBI_CSCRF_STANDARDS } from "../../../../prisma/seed-data/sebi-cscrf-catalog";
import {
  categoryScopeSummary,
  getCategoryMeta,
  isReCategory,
} from "@/lib/sebi/profile";
import {
  getSebiReadiness,
  getSebiCci,
  findLatestSebiAssessment,
} from "@/lib/sebi/assessment";
import { StartSebiAssessment } from "./profile/StartSebiAssessment";
import {
  CciGauge,
  FunctionRadar,
  StatusMixBars,
  ChartLegend,
} from "./SebiCharts";

export const dynamic = "force-dynamic";

function scoreTone(score: number): "ok" | "risk" | "bad" {
  if (score >= 70) return "ok";
  if (score >= 40) return "risk";
  return "bad";
}

const railTone: Record<"ok" | "risk" | "bad", string> = {
  ok: "bg-success",
  risk: "bg-warning",
  bad: "bg-danger",
};

/* Consolidated reports/exports menu — a no-JS <details> dropdown so the
   workspace header stays a clean primary-action + one menu instead of a wall
   of equal-weight pills. */
function ReportMenu() {
  const itemCls =
    "text-foreground hover:bg-surface-muted block rounded-md px-3 py-2 text-sm transition";
  const labelCls =
    "text-text-tertiary px-3 pt-3 pb-1 text-[11px] font-semibold tracking-wide uppercase first:pt-1";
  return (
    <details className="relative">
      <summary className="border-border bg-card hover:bg-surface-muted rounded-btn flex h-11 cursor-pointer list-none items-center gap-2 border px-5 text-sm font-medium select-none [&::-webkit-details-marker]:hidden">
        Reports &amp; exports
        <span aria-hidden className="text-muted-foreground text-xs">
          ▾
        </span>
      </summary>
      <div className="rounded-card border-border bg-card shadow-lift absolute right-0 z-30 mt-2 w-72 overflow-hidden border p-1.5">
        {/* eslint-disable @next/next/no-html-link-for-pages */}
        <p className={labelCls}>Cyber Capability Index</p>
        <a className={itemCls} href="/api/sebi/report?report=cci">
          CCI report (CSV)
        </a>
        <a className={itemCls} href="/api/sebi/report?report=cci&format=pdf">
          CCI report (PDF)
        </a>
        <p className={labelCls}>Compliance &amp; board</p>
        <a className={itemCls} href="/api/sebi/report?report=compliance">
          Compliance status (CSV)
        </a>
        <a className={itemCls} href="/api/sebi/report?report=board">
          Board report (CSV)
        </a>
        <a className={itemCls} href="/api/sebi/report?report=board&format=pdf">
          Board report (PDF)
        </a>
        <p className={labelCls}>Audit</p>
        <a className={itemCls} href="/api/sebi/auditor-pack">
          Auditor evidence pack
        </a>
        <a className={itemCls} href="/api/sebi/report">
          Full SEBI report (CSV)
        </a>
        <p className={labelCls}>NSE/BSE upload pack</p>
        <a className={itemCls} href="/api/sebi/nse-bse-pack">
          Download all (ZIP)
        </a>
        <a className={itemCls} href="/api/sebi/nse-bse-pack/scope-of-audit">
          Scope of audit
        </a>
        <a className={itemCls} href="/api/sebi/nse-bse-pack/tor-cyber-audit">
          Cyber-audit ToR (Mid-size)
        </a>
        <a className={itemCls} href="/api/sebi/nse-bse-pack/exception-format">
          Exception format
        </a>
        <a
          className={itemCls}
          href="/api/sebi/nse-bse-pack/auditor-declaration"
        >
          Auditor declaration
        </a>
        {/* eslint-enable @next/next/no-html-link-for-pages */}
      </div>
    </details>
  );
}

export default async function SebiWorkspacePage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="SEBI CSCRF"
          icon={<ShieldCheck className="h-3.5 w-3.5" />}
          title="SEBI CSCRF Workspace"
          subtitle="SEBI's Cyber Security & Cyber Resilience Framework as a standalone product — graded scoping, Cyber Capability Index and a function-by-function readiness view. Add it to your plan to begin."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const profile = await prisma.sebiProfile.findUnique({ where: { orgId } });
  if (!profile) {
    return (
      <Section>
        <PageHeader
          eyebrow="SEBI CSCRF"
          icon={<ShieldCheck className="h-3.5 w-3.5" />}
          title="SEBI CSCRF Workspace"
          subtitle="First, declare your Regulated-Entity type and CSCRF category so we can scope the framework to your obligations."
        />
        <Link href="/sebi/profile" className="mt-4 inline-block">
          <Button>Complete RE profile</Button>
        </Link>
      </Section>
    );
  }

  const categoryMeta = isReCategory(profile.reCategory)
    ? getCategoryMeta(profile.reCategory)
    : null;
  const scope = isReCategory(profile.reCategory)
    ? categoryScopeSummary(SEBI_CSCRF_STANDARDS, profile.reCategory)
    : null;

  const latest = await findLatestSebiAssessment(orgId);
  if (!latest) {
    return (
      <Section>
        <PageHeader
          eyebrow="SEBI CSCRF"
          icon={<ShieldCheck className="h-3.5 w-3.5" />}
          title="SEBI CSCRF Workspace"
          subtitle={
            <>
              {categoryMeta?.label} · {scope?.inScope}/{scope?.total} CSCRF
              standards in scope. Start your assessment to track readiness and
              your Cyber Capability Index.
            </>
          }
        />
        <StartSebiAssessment hasProfile />
      </Section>
    );
  }

  const [readiness, cci] = await Promise.all([
    getSebiReadiness(orgId),
    getSebiCci(orgId),
  ]);

  return (
    <Section>
      <PageHeader
        eyebrow="SEBI CSCRF"
        icon={<ShieldCheck className="h-3.5 w-3.5" />}
        title="SEBI CSCRF Workspace"
        subtitle={
          <>
            {categoryMeta?.label}
            {profile.categorySource === "admin_override"
              ? " · admin override"
              : " · self-declared"}
          </>
        }
        actions={
          <>
            <Link href="/sebi/assessment">
              <Button>Continue assessment</Button>
            </Link>
            <ReportMenu />
          </>
        }
      />

      {/* Headline KPIs */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(() => {
          const cciVariant = cci
            ? cci.overall.index >= 71
              ? "success"
              : cci.overall.index >= 51
                ? "warning"
                : "danger"
            : "default";
          const readyVariant = readiness
            ? readiness.readinessScore >= 70
              ? "success"
              : readiness.readinessScore >= 40
                ? "warning"
                : "danger"
            : "default";
          return (
            <>
              <KPICard
                label="Cyber Capability Index"
                value={cci ? `${cci.overall.index}` : "—"}
                hint="Annexure-K weighted · out of 100"
                variant={cciVariant}
              />
              <KPICard
                label="CCI maturity band"
                value={cci ? cci.overall.band.label : "—"}
                hint="SEBI CSCRF Table 24"
                variant={cciVariant}
              />
              <KPICard
                label="Readiness"
                value={readiness ? `${readiness.readinessScore}%` : "—"}
                hint="Implemented across in-scope standards"
                variant={readyVariant}
              />
              <KPICard
                label="Standards answered"
                value={
                  readiness ? `${readiness.answered}/${readiness.total}` : "—"
                }
                hint="In-scope CSCRF standards assessed"
                variant="primary"
              />
            </>
          );
        })()}
      </div>

      {/* Posture analytics */}
      {readiness && (
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          <Card>
            <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Cyber Capability Index
            </p>
            <div className="mt-2">
              <CciGauge
                value={cci ? cci.overall.index : null}
                bandLabel={cci ? cci.overall.band.label : null}
              />
            </div>
            <p className="text-text-tertiary mt-1 text-center text-xs">
              SEBI CSCRF Table 24 bands · thresholds at 51 / 71 / 91
            </p>
          </Card>

          <Card>
            <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Function coverage radar
            </p>
            <FunctionRadar
              axes={readiness.byFunction.map((f) => ({
                key: f.fn.toUpperCase(),
                readiness: f.score,
                cci: cci?.byFunction.find((c) => c.fn === f.fn)?.index ?? null,
              }))}
            />
            <ChartLegend
              items={[
                { color: "var(--primary)", label: "Readiness %" },
                ...(cci
                  ? [
                      {
                        color: "var(--warning)",
                        label: "CCI by function",
                        dashed: true,
                      },
                    ]
                  : []),
              ]}
            />
          </Card>

          <Card>
            <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Standard status mix
            </p>
            <div className="mt-4">
              <StatusMixBars
                rows={readiness.byFunction.map((f) => ({
                  key: f.fn.toUpperCase(),
                  label: f.label,
                  implemented: f.implemented,
                  partial: f.partial,
                  open: f.notImplemented,
                  na: f.na,
                }))}
              />
            </div>
            <ChartLegend
              items={[
                { color: "var(--success)", label: "Implemented" },
                { color: "var(--warning)", label: "Partial" },
                { color: "var(--danger)", label: "Open" },
                { color: "var(--border-strong)", label: "N/A" },
              ]}
            />
          </Card>
        </div>
      )}

      {/* Per-function readiness */}
      <h2 className="mt-8 text-lg font-semibold">
        Readiness by CSCRF function
      </h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {readiness?.byFunction.map((f) => {
          const fnCci = cci?.byFunction.find((c) => c.fn === f.fn);
          const tone = scoreTone(f.score);
          return (
            <Card key={f.fn} hover className="relative overflow-hidden pl-7">
              <span
                aria-hidden
                className={cn(
                  "absolute top-0 bottom-0 left-0 w-1.5 rounded-r-full",
                  railTone[tone],
                )}
              />
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{f.label}</p>
                <StatusChip tone={tone}>{f.score}%</StatusChip>
              </div>
              <Progress
                value={f.score}
                tone={tone}
                className="mt-3"
                label={f.label}
              />
              <div className="text-muted-foreground mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <span>
                  <span className="text-foreground font-semibold tabular-nums">
                    {f.implemented}
                  </span>{" "}
                  implemented
                </span>
                <span>{f.partial} partial</span>
                <span>{f.notImplemented} open</span>
                {f.na > 0 && <span>{f.na} N/A</span>}
                {fnCci && (
                  <span className="text-text-tertiary">CCI {fnCci.index}</span>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Scope summary */}
      {scope && (
        <p className="text-text-tertiary mt-6 text-xs">
          Graded scope for {categoryMeta?.label}: {scope.inScope} of{" "}
          {scope.total} CSCRF standards in scope ({scope.exemptCount} exempted
          by category per the SEBI CSCRF Exemption Table, circular dated Aug 20,
          2024).
        </p>
      )}
    </Section>
  );
}
