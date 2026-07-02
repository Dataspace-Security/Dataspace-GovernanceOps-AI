import { prisma } from "@/lib/prisma";
import type { ApprovalKind } from "@prisma/client";

/** Default maker-checker chains per request kind. */
export const DEFAULT_CHAINS: Record<ApprovalKind, string[]> = {
  assessment: ["Manager Review", "Compliance Review"],
  policy: ["Compliance Review", "DPO Approval"],
  exception: ["Manager Review", "Compliance Review"],
  risk_acceptance: ["Compliance Review", "Executive Sign-off"],
};

type Step = { order: number; approverRole: string };

/** Get the org's active workflow for a kind, creating a default chain if none. */
export async function getOrCreateWorkflow(orgId: string, kind: ApprovalKind) {
  const existing = await prisma.approvalWorkflow.findFirst({
    where: { orgId, kind, isActive: true },
  });
  if (existing) return existing;
  const steps: Step[] = DEFAULT_CHAINS[kind].map((approverRole, i) => ({
    order: i,
    approverRole,
  }));
  return prisma.approvalWorkflow.create({
    data: { orgId, kind, steps, isActive: true },
  });
}

/** Open a maker-checker request and materialise its steps. */
export async function openRequest(
  orgId: string,
  kind: ApprovalKind,
  targetType: string,
  targetId: string,
) {
  const workflow = await getOrCreateWorkflow(orgId, kind);
  const steps = (workflow.steps as Step[]) ?? [];
  return prisma.approvalRequest.create({
    data: {
      workflowId: workflow.id,
      targetType,
      targetId,
      status: "pending",
      currentStep: 0,
      approvalSteps: {
        create: steps.map((s) => ({
          order: s.order,
          approverRole: s.approverRole,
        })),
      },
    },
    include: { approvalSteps: { orderBy: { order: "asc" } } },
  });
}

/**
 * Decide the current step. Approve → advance (or finalise + lock); reject →
 * lock as rejected. Returns the updated request.
 */
export async function decideStep(
  requestId: string,
  decision: "approved" | "rejected",
  comment: string | undefined,
  approverUserId: string,
) {
  const request = await prisma.approvalRequest.findUnique({
    where: { id: requestId },
    include: { approvalSteps: { orderBy: { order: "asc" } } },
  });
  if (!request || request.status !== "pending") return null;

  const step = request.approvalSteps.find(
    (s) => s.order === request.currentStep,
  );
  if (!step) return null;

  await prisma.approvalStep.update({
    where: { id: step.id },
    data: {
      decision,
      comment: comment ?? null,
      approverUserId,
      decidedAt: new Date(),
    },
  });

  if (decision === "rejected") {
    return prisma.approvalRequest.update({
      where: { id: requestId },
      data: { status: "rejected" },
    });
  }
  const isLast = request.currentStep >= request.approvalSteps.length - 1;
  return prisma.approvalRequest.update({
    where: { id: requestId },
    data: isLast
      ? { status: "approved" }
      : { currentStep: request.currentStep + 1 },
  });
}
