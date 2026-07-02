import { notFound } from "next/navigation";
import { requireClientAccess } from "@/lib/consultant";
import { buildAssessmentView } from "@/lib/compliance/assessment-view";
import { reconcileAssessmentScope } from "@/lib/compliance/engine";
import { prisma } from "@/lib/prisma";
import { Section, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, UserCog } from "lucide-react";
import { AssessmentView } from "../../../../compliance/[id]/AssessmentView";

export const dynamic = "force-dynamic";

/**
 * Consultant-scoped checklist editor (S42) — lets an engaged consultant answer
 * controls + attach evidence on a client's behalf. Authorized by engagement
 * (requireClientAccess), not org membership. The item/evidence APIs accept the
 * same engagement check, and every edit is audited as the consultant.
 */
export default async function ConsultantAssessmentEditor({
  params,
}: {
  params: Promise<{ clientOrgId: string; id: string }>;
}) {
  const { clientOrgId, id } = await params;
  await requireClientAccess(clientOrgId);

  // The assessment must belong to THIS client org (no cross-client access).
  const owned = await prisma.assessment.findFirst({
    where: { id, orgId: clientOrgId },
    select: { id: true },
  });
  if (!owned) notFound();

  await reconcileAssessmentScope(id);
  const view = await buildAssessmentView(id, clientOrgId);
  if (!view) notFound();

  const org = await prisma.organization.findUnique({
    where: { id: clientOrgId },
    select: { name: true },
  });

  return (
    <Section>
      <Link
        href={`/consultant/${clientOrgId}`}
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="h-4 w-4" /> Back to {org?.name ?? "client"}
      </Link>

      <Card className="border-primary/30 bg-accent/20 mb-6 flex items-center gap-3">
        <UserCog className="text-primary h-5 w-5 shrink-0" aria-hidden />
        <p className="text-sm">
          <span className="font-semibold">
            Editing on behalf of {org?.name ?? "this client"}.
          </span>{" "}
          <span className="text-muted-foreground">
            Your answers and evidence are recorded against the client&apos;s
            assessment and attributed to you in the audit log.
          </span>
        </p>
      </Card>

      <AssessmentView
        view={view}
        hideProgramLinks
        eyebrow={`${org?.name ?? "Client"} · Assessment`}
        taskCenterHref={`/consultant/${clientOrgId}`}
      />
    </Section>
  );
}
