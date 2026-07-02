import { ShieldCheck, Plus, ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Badge, Button, Card, Progress, Section } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ReadinessRing } from "./ReadinessRing";

export const dynamic = "force-dynamic";

const ROLE_LABEL: Record<string, string> = {
  data_fiduciary: "Data Fiduciary",
  significant_data_fiduciary: "Significant Data Fiduciary",
  data_processor: "Data Processor",
  govt_entity: "Government Entity",
  exempt: "Exempt",
};

export default async function CompliancePage() {
  const user = await requireUser();

  // The core compliance flow is DPDP-centric. Standalone frameworks (e.g. SEBI
  // CSCRF) have their own workspace + assessment, so exclude SEBI-only
  // assessments from this list.
  const assessments = user.orgId
    ? await prisma.assessment.findMany({
        where: { orgId: user.orgId, frameworkIds: { has: "dpdp" } },
        orderBy: { createdAt: "desc" },
        include: {
          companyProfile: { select: { name: true, industrySector: true } },
          classification: { select: { role: true } },
          _count: { select: { items: true } },
        },
      })
    : [];

  return (
    <Section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            Compliance assessments
          </h1>
          <p className="text-muted-foreground mt-2">
            Assess your organisation against the DPDP Act — gaps, evidence,
            readiness and an action plan.
          </p>
        </div>
        <Button href="/compliance/new">
          <Plus className="h-4 w-4" /> New assessment
        </Button>
      </div>

      {assessments.length === 0 ? (
        <Card className="mt-8 flex flex-col items-center py-14 text-center">
          <span className="bg-accent text-primary grid h-14 w-14 place-items-center rounded-2xl">
            <ShieldCheck className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold">No assessments yet</h2>
          <p className="text-muted-foreground mt-2 max-w-md text-sm">
            Run your first assessment to classify your organisation, build a
            control checklist, and see your DPDP readiness score.
          </p>
          <Button href="/compliance/new" className="mt-6">
            Start an assessment <ArrowRight className="h-4 w-4" />
          </Button>
        </Card>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {assessments.map((a) => (
            <Link key={a.id} href={`/compliance/${a.id}`} className="group">
              <Card hover className="flex h-full items-center gap-5">
                <ReadinessRing value={a.readinessScore} size={72} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-bold">
                    {a.companyProfile.name}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    {a.companyProfile.industrySector}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {a.classification && (
                      <Badge variant="neutral">
                        {ROLE_LABEL[a.classification.role] ??
                          a.classification.role}
                      </Badge>
                    )}
                    <Badge variant="default">{a._count.items} questions</Badge>
                    {a.blockedCount > 0 && (
                      <Badge variant="warning">
                        ⛔ {a.blockedCount} blocked
                      </Badge>
                    )}
                  </div>
                  <div className="mt-3">
                    <Progress
                      value={a.readinessScore}
                      label={`${a.readinessScore}% ready`}
                    />
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </Section>
  );
}
