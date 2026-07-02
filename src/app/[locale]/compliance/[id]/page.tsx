import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { requireOrg } from "@/lib/compliance/tenant";
import { buildAssessmentView } from "@/lib/compliance/assessment-view";
import { reconcileAssessmentScope } from "@/lib/compliance/engine";
import { isConsultant } from "@/lib/consultant-rbac";
import { prisma } from "@/lib/prisma";
import { Section } from "@/components/ui";
import { NewControlsBanner } from "@/components/NewControlsBanner";
import { AssessmentView } from "./AssessmentView";

export const dynamic = "force-dynamic";

export default async function AssessmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // This is the org-member assessment workspace. A consultant has no home org;
  // requireOrg would mint a stray org for them, so route them to their own
  // engagement-scoped editor instead (S42).
  const me = await requireUser();
  if (isConsultant(me.role) && !me.orgId) {
    const a = await prisma.assessment.findUnique({
      where: { id },
      select: { orgId: true },
    });
    const locale = await getLocale();
    redirect(
      a
        ? `/${locale}/consultant/${a.orgId}/assessment/${id}`
        : `/${locale}/consultant`,
    );
  }

  const { orgId } = await requireOrg();

  // Self-heal scope on open: if the control library gained/lost controls since
  // this assessment was created (e.g. a regulator added a standard, reseeded),
  // bring it in line before rendering. Tenant-checked, idempotent, no-op when
  // already current. SEBI assessments reconcile via their own path.
  const owned = await prisma.assessment.findFirst({
    where: { id, orgId },
    select: { id: true },
  });
  if (owned) await reconcileAssessmentScope(id);

  const view = await buildAssessmentView(id, orgId);
  if (!view) notFound();

  return (
    <Section>
      <NewControlsBanner assessmentId={id} showFeedLink />
      <AssessmentView view={view} />
    </Section>
  );
}
