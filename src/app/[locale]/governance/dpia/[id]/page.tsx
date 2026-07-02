import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { hasPlanFeature } from "@/lib/billing";
import { getDpia, getDpiaLinkOptions } from "@/lib/dpia/queries";
import { summarizeDpia } from "@/lib/dpia/risk";
import { Card, PageHeader, Section, StatusChip } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ClipboardCheck } from "lucide-react";
import { DpiaWorkflow } from "./DpiaWorkflow";

export const dynamic = "force-dynamic";

const BAND_TONE: Record<string, "ok" | "risk" | "bad" | "idle"> = {
  low: "ok",
  medium: "risk",
  high: "bad",
  severe: "bad",
};

export default async function DpiaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const locale = await getLocale();
  if (!user.orgId || !(await hasPlanFeature(user.orgId, "governance"))) {
    redirect(`/${locale}/dashboard`);
  }
  const { id } = await params;
  const dpia = await getDpia(id, user.orgId);
  if (!dpia) notFound();
  const linkOptions = await getDpiaLinkOptions(user.orgId);

  const summary = summarizeDpia(
    {
      inherentLikelihood: dpia.inherentLikelihood,
      inherentSeverity: dpia.inherentSeverity,
    },
    dpia.risks,
  );

  return (
    <Section>
      <Link
        href="/governance/dpia"
        className="text-muted-foreground text-sm hover:underline"
      >
        ← All assessments
      </Link>
      <PageHeader
        className="mt-3"
        eyebrow="DPIA"
        icon={<ClipboardCheck className="h-3.5 w-3.5" />}
        title={<>{dpia.title}</>}
        subtitle={
          <span className="capitalize">
            {dpia.status.replace("_", " ")} ·{" "}
            {dpia.owner ? `owner ${dpia.owner}` : "no owner"}
          </span>
        }
        actions={
          <>
            <StatusChip tone={BAND_TONE[summary.inherentBand]}>
              Inherent: {summary.inherentBand}
            </StatusChip>
            <StatusChip tone={BAND_TONE[summary.residualBand]}>
              Residual: {summary.residualBand}
            </StatusChip>
          </>
        }
      />

      <div className="mt-6 grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <DpiaWorkflow
          dpia={{
            id: dpia.id,
            status: dpia.status,
            title: dpia.title,
            processingDesc: dpia.processingDesc ?? "",
            necessity: dpia.necessity ?? "",
            proportionality: dpia.proportionality ?? "",
            owner: dpia.owner ?? "",
            inherentLikelihood: dpia.inherentLikelihood,
            inherentSeverity: dpia.inherentSeverity,
            decision: dpia.decision ?? "",
            risks: dpia.risks.map((r) => ({
              id: r.id,
              description: r.description,
              likelihood: r.likelihood,
              severity: r.severity,
              mitigation: r.mitigation ?? "",
              mitigationOwner: r.mitigationOwner ?? "",
              mitigated: r.mitigated,
            })),
            links: dpia.links.map((l) => ({
              id: l.id,
              kind: l.kind,
              label: l.label,
            })),
          }}
          linkOptions={linkOptions}
        />

        <Card>
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Timeline
          </p>
          <ol className="mt-3 space-y-2.5">
            {dpia.events.map((e) => (
              <li key={e.id} className="flex gap-3 text-sm">
                <span className="bg-primary mt-1.5 h-2 w-2 shrink-0 rounded-full" />
                <div className="min-w-0">
                  <span className="font-medium capitalize">
                    {e.action.replace(/_/g, " ")}
                  </span>
                  {e.note && (
                    <span className="text-muted-foreground"> — {e.note}</span>
                  )}
                  <span className="text-text-tertiary block text-[11px]">
                    {e.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </Section>
  );
}
