import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import {
  Section,
  Button,
  StatusChip,
  PageHeader,
  Progress,
} from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, ClipboardCheck } from "lucide-react";
import { simulatorScore } from "@/lib/iso/audit-sim";
import { ISO_STAGE2_QUESTIONS } from "@/content/iso-stage2-questions";
import { IsoAuditSimConsole } from "./IsoAuditSimConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoAuditSimPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">Mock Audit</h1>
        <p className="text-muted-foreground mt-2">
          ISO/IEC 27001 is not enabled for your organisation.
        </p>
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const rows = await prisma.isoAuditSimResponse.findMany({
    where: { orgId },
    select: { questionId: true, status: true, note: true },
  });
  const score = simulatorScore(rows);
  const responses: Record<string, { status: string; note: string | null }> = {};
  for (const r of rows)
    responses[r.questionId] = { status: r.status, note: r.note };

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Clause 9.2 — Stage 2 rehearsal"
        icon={<ClipboardCheck className="h-4 w-4" />}
        title="Mock Stage 2 Audit"
        subtitle="Rehearse the certification (Stage 2) audit before the real thing. Self-rate each question the way an auditor would — evidenced, partial or a gap — and see where you're ready and where to focus."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={score.overall}
              size={76}
              thickness={0.13}
              arc={arcFor(score.overall)}
            >
              <span className="text-base font-bold tabular-nums">
                {score.overall}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Mock readiness</p>
              <p className="text-muted-foreground text-xs">
                {score.answered}/{score.total} questions rated
              </p>
              <div className="mt-1.5">
                {!score.started ? (
                  <StatusChip tone="risk">Not started</StatusChip>
                ) : score.gaps > 0 ? (
                  <StatusChip tone="bad">
                    {score.gaps} gap{score.gaps === 1 ? "" : "s"} to close
                  </StatusChip>
                ) : score.overall >= 80 ? (
                  <StatusChip tone="ok">Audit-ready</StatusChip>
                ) : (
                  <StatusChip tone="risk">Keep building evidence</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Rated", value: `${score.answered}/${score.total}` },
          { label: "Gaps", value: score.gaps },
          {
            label: "Weakest area",
            value: score.weakest[0] ? score.weakest[0].label : "—",
          },
        ]}
      />

      {/* Per-area readiness bars (server-rendered from the score). */}
      <div className="rounded-card border-border bg-card mb-6 grid gap-3 border p-4 sm:grid-cols-2">
        {score.areas.map((a) => (
          <div key={a.key} className="flex items-center gap-3">
            <span className="w-44 shrink-0 truncate text-[13px] font-medium">
              {a.label}
              <span className="text-text-tertiary ml-1 text-xs">{a.ref}</span>
            </span>
            <div className="min-w-0 flex-1">
              <Progress value={a.answered === 0 ? 0 : a.pct} />
            </div>
            <span className="text-text-tertiary w-16 text-right text-xs tabular-nums">
              {a.answered === 0 ? "—" : `${a.pct}%`}
            </span>
          </div>
        ))}
      </div>

      <IsoAuditSimConsole
        questions={ISO_STAGE2_QUESTIONS}
        responses={responses}
      />
    </div>
  );
}
