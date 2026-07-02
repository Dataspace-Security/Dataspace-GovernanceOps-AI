import {
  FileText,
  BarChart3,
  ShieldCheck,
  AlertTriangle,
  Building2,
} from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Sparkles } from "lucide-react";
import { Button, Card, Section, PageHeader } from "@/components/ui";
import { RailLayout } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ReadinessRing } from "../compliance/ReadinessRing";

export const dynamic = "force-dynamic";

const REPORT_TYPES = [
  { label: "Executive", icon: BarChart3 },
  { label: "Detailed", icon: FileText },
  { label: "RoPA", icon: ShieldCheck },
  { label: "Risk", icon: AlertTriangle },
  { label: "Vendor", icon: Building2 },
];

export default async function ReportsPage() {
  const user = await requireUser();
  const assessments = user.orgId
    ? await prisma.assessment.findMany({
        where: { orgId: user.orgId },
        orderBy: { createdAt: "desc" },
        include: { companyProfile: { select: { name: true } } },
      })
    : [];

  return (
    <Section>
      <PageHeader
        eyebrow="Insights"
        icon={<BarChart3 className="h-3.5 w-3.5" />}
        title="Insights"
        subtitle="Audit-ready exports and executive dashboards for each assessment."
      />

      {assessments.length === 0 ? (
        <Card className="mt-8 text-center">
          <p className="text-muted-foreground">
            No assessments yet. Run an assessment to generate reports.
          </p>
          <Button href="/compliance/new" className="mt-4">
            Start an assessment
          </Button>
        </Card>
      ) : (
        <RailLayout
          className="mt-6"
          rail={
            <Card className="ac-reveal">
              <span
                className="grid h-8 w-8 place-items-center rounded-lg text-white"
                style={{
                  background: "linear-gradient(135deg,#0071e3,#6a4ad6)",
                }}
              >
                <Sparkles className="h-4 w-4" />
              </span>
              <p className="mt-3 text-sm font-semibold">Report formats</p>
              <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                Every assessment can be exported as a board-ready PDF, a
                multi-sheet Excel workbook, or a DOCX. The Executive view is a
                live dashboard; the Audit view is an immutable trail.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {REPORT_TYPES.map((r) => (
                  <span
                    key={r.label}
                    className="bg-surface-muted text-muted-foreground inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium"
                  >
                    <r.icon className="text-primary h-3 w-3" /> {r.label}
                  </span>
                ))}
              </div>
            </Card>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {assessments.map((a) => (
              <Card
                key={a.id}
                padded={false}
                className="ac-reveal flex flex-col overflow-hidden"
              >
                {/* Tinted thumbnail */}
                <div className="bg-accent flex items-center justify-center py-6">
                  <ReadinessRing value={a.readinessScore} size={72} />
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="truncate text-sm font-semibold">
                    {a.companyProfile.name}
                  </p>
                  <p className="text-text-tertiary mt-0.5 text-xs">
                    {a.readinessScore}% ready ·{" "}
                    {a.createdAt.toISOString().slice(0, 10)}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <a
                      href={`/api/compliance/${a.id}/report.pdf?kind=executive`}
                      className="rounded bg-[#fbeaeb] px-1.5 py-0.5 text-[10px] font-bold text-[#c5303a]"
                    >
                      PDF
                    </a>
                    <a
                      href={`/api/compliance/${a.id}/report.xlsx`}
                      className="rounded bg-[#e8f6ee] px-1.5 py-0.5 text-[10px] font-bold text-[#1a9e54]"
                    >
                      XLSX
                    </a>
                    <Link
                      href={`/reports/${a.id}/audit`}
                      className="text-text-tertiary text-[11px] font-medium hover:underline"
                    >
                      Audit
                    </Link>
                    <Link
                      href={`/reports/${a.id}`}
                      className="text-primary ml-auto text-xs font-semibold"
                    >
                      Open ›
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </RailLayout>
      )}
    </Section>
  );
}
