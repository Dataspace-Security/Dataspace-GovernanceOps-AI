import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { Section } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { ApprovalsQueue } from "./ApprovalsQueue";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "approvals")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Approvals"
        description="Maker-checker workflows for assessments, policies, exceptions and risk acceptances — with a full audit trail and lock-on-approve."
        upgradeTo={upgradePlanFor("approvals")}
      />
    );
  }

  const requests = await prisma.approvalRequest.findMany({
    where: { workflow: { orgId: user.orgId } },
    orderBy: { createdAt: "desc" },
    include: {
      workflow: { select: { kind: true } },
      approvalSteps: { orderBy: { order: "asc" } },
    },
  });

  return (
    <Section>
      <h1 className="text-3xl font-extrabold tracking-tight">Approvals</h1>
      <p className="text-muted-foreground mt-2">
        Maker-checker workflow queue. Approving advances the chain; the final
        approval locks the item.
      </p>
      <ApprovalsQueue
        requests={requests.map((r) => ({
          id: r.id,
          kind: r.workflow.kind,
          targetType: r.targetType,
          targetId: r.targetId,
          status: r.status,
          currentStep: r.currentStep,
          createdAt: r.createdAt.toISOString().slice(0, 10),
          steps: r.approvalSteps.map((s) => ({
            order: s.order,
            approverRole: s.approverRole,
            decision: s.decision,
          })),
        }))}
      />
    </Section>
  );
}
