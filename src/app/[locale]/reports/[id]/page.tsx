import { notFound } from "next/navigation";
import {
  FileText,
  FileSpreadsheet,
  ClipboardCheck,
  ListChecks,
} from "lucide-react";
import { requireOrg } from "@/lib/compliance/tenant";
import { buildReportModel } from "@/lib/compliance/report";
import {
  Badge,
  Card,
  Progress,
  Section,
  Stat,
  PageHeader,
} from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ReadinessRing } from "../../compliance/ReadinessRing";

export const dynamic = "force-dynamic";

const RATING_VARIANT = {
  high: "danger",
  med: "warning",
  low: "neutral",
} as const;

export default async function ExecutiveDashboard({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { orgId } = await requireOrg();
  const { id } = await params;
  const m = await buildReportModel(id, orgId);
  if (!m) notFound();

  const closed = m.remediation.filter((r) => r.status === "closed").length;
  const remPct = m.remediation.length
    ? Math.round((closed / m.remediation.length) * 100)
    : 0;

  return (
    <Section>
      <PageHeader
        eyebrow="Report"
        icon={<FileText className="h-3.5 w-3.5" />}
        title={m.company}
        subtitle={
          <>
            {m.roleLabel} · Generated {m.generatedAt.toISOString().slice(0, 10)}
          </>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/compliance/${id}`}
              className="rounded-btn border-border hover:bg-surface-muted inline-flex items-center gap-1.5 border px-3 py-2 text-sm font-semibold"
            >
              <ListChecks className="h-4 w-4" /> Checklist
            </Link>
            <Link
              href={`/reports/${id}/audit`}
              className="rounded-btn border-border hover:bg-surface-muted inline-flex items-center gap-1.5 border px-3 py-2 text-sm font-semibold"
            >
              <ClipboardCheck className="h-4 w-4" /> Audit
            </Link>
            <a
              href={`/api/compliance/${id}/report.pdf?kind=executive`}
              className="rounded-btn bg-primary text-primary-foreground hover:bg-primary-hover inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold"
            >
              <FileText className="h-4 w-4" /> PDF
            </a>
            <a
              href={`/api/compliance/${id}/report.xlsx`}
              className="rounded-btn border-border hover:bg-surface-muted inline-flex items-center gap-1.5 border px-3 py-2 text-sm font-semibold"
            >
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </a>
          </div>
        }
      />

      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        <Card className="flex items-center gap-5">
          <ReadinessRing value={m.readiness} size={104} />
          <div>
            <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
              Readiness
            </p>
            <p className="text-3xl font-extrabold">{m.readiness}%</p>
            <p className="text-muted-foreground text-sm">{m.maturityLabel}</p>
          </div>
        </Card>

        <Card>
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Readiness estimator
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Effort</dt>
              <dd className="font-semibold capitalize">{m.effort ?? "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Timeline</dt>
              <dd className="font-semibold">
                {m.estimatedDays ? `${m.estimatedDays} days` : "—"}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Budget</dt>
              <dd className="font-semibold">{m.budgetBand ?? "—"}</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            By framework
          </p>
          <div className="mt-3 space-y-3">
            {m.frameworks.map((f) => (
              <div key={f.key}>
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{f.name}</span>
                  <span className="font-semibold">{f.score}%</span>
                </div>
                <Progress value={f.score} className="mt-1" />
              </div>
            ))}
          </div>
        </Card>
      </div>

      {m.executiveSummary && (
        <Card className="border-primary/30 bg-accent/20 mt-5">
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            {m.aiGenerated ? "✨ AI summary" : "Summary"}
          </p>
          <p className="mt-2 text-sm leading-relaxed">{m.executiveSummary}</p>
        </Card>
      )}

      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Controls" value={String(m.counts.controls)} />
        <Stat label="Open gaps" value={String(m.counts.openGaps)} />
        <Stat label="Blocked" value={String(m.counts.blocked)} />
        <Stat label="Evidence" value={String(m.counts.evidence)} />
      </div>

      {m.benchmark && (
        <Card className="mt-5">
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Benchmark · {m.benchmark.industry} (n={m.benchmark.sampleSize})
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-6">
            <div>
              <p className="text-2xl font-extrabold">{m.readiness}%</p>
              <p className="text-muted-foreground text-xs">You</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold">
                {m.benchmark.avgReadiness}%
              </p>
              <p className="text-muted-foreground text-xs">Industry avg</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold">{m.benchmark.p90}%</p>
              <p className="text-muted-foreground text-xs">Top 10%</p>
            </div>
            <Badge
              variant={
                m.readiness >= m.benchmark.avgReadiness ? "success" : "warning"
              }
            >
              {m.readiness >= m.benchmark.avgReadiness ? "Above" : "Below"}{" "}
              average
            </Badge>
            <span className="text-muted-foreground text-xs">
              Next review due {m.reviewDueDate}
            </span>
          </div>
          <p className="text-muted-foreground mt-2 text-xs">
            Anonymised peer comparison (k-anonymity ≥ 5) — no per-organisation
            data exposed.
          </p>
        </Card>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-bold">Top risks</h2>
          {m.topRisks.length === 0 ? (
            <p className="text-muted-foreground mt-3 text-sm">
              No high-priority risks open. 🎉
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {m.topRisks.map((r) => (
                <li
                  key={r.control}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="min-w-0 truncate">{r.control}</span>
                  <Badge variant={RATING_VARIANT[r.rating]}>
                    {r.rating.toUpperCase()}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="text-lg font-bold">Remediation</h2>
          {m.remediation.length === 0 ? (
            <p className="text-muted-foreground mt-3 text-sm">
              No remediation tasks yet. Accept action-plan items to create them.
            </p>
          ) : (
            <>
              <p className="text-muted-foreground mt-2 text-sm">
                {closed} of {m.remediation.length} closed
              </p>
              <Progress value={remPct} className="mt-2" />
              <ul className="mt-4 space-y-2 text-sm">
                {m.remediation.slice(0, 6).map((r, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="min-w-0 truncate">{r.title}</span>
                    <span className="text-muted-foreground capitalize">
                      {r.status.replace("_", " ")}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>
    </Section>
  );
}
