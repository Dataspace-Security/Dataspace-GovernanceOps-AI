import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

/**
 * Remediation-task automation. A task is 1:1 with an assessment item (its
 * control). When the control's state changes — evidence arrives, or it's marked
 * implemented — the linked task should move on its own, so the Action Center
 * reflects reality without manual clicks.
 *
 * Forward-only: automation never reopens a closed task and never downgrades a
 * task an owner has already advanced. Humans can still set any status manually.
 */

export type RemediationStatus = "open" | "in_progress" | "blocked" | "closed";

export type AutoTaskInput = {
  taskStatus: string; // current RemediationTask.status
  itemStatus: string; // AssessmentItem.status
  hasEvidence: boolean; // the item has at least one evidence row
};

/** Pure: the status a linked task should auto-move to, or null for no change. */
export function resolveAutoTaskStatus(
  i: AutoTaskInput,
): RemediationStatus | null {
  if (i.taskStatus === "closed") return null; // terminal — never auto-reopen
  // Control satisfied → close the task.
  if (i.itemStatus === "implemented") return "closed";
  // Work has demonstrably begun (evidence or partial) → leave "open" behind.
  const started = i.itemStatus === "partial" || i.hasEvidence;
  if (started && i.taskStatus === "open") return "in_progress";
  return null;
}

export type ReconcileResult = {
  taskId: string;
  from: string;
  to: string;
} | null;

/**
 * Reconcile the remediation task linked to an assessment item against the
 * item's current status + evidence. Updates + audits only when the status
 * actually changes. Never throws into the caller (sync/route must not break).
 */
export async function reconcileTaskForItem(
  assessmentItemId: string,
  actorId: string | null = null,
): Promise<ReconcileResult> {
  try {
    const task = await prisma.remediationTask.findUnique({
      where: { assessmentItemId },
      select: { id: true, status: true },
    });
    if (!task) return null;

    const item = await prisma.assessmentItem.findUnique({
      where: { id: assessmentItemId },
      select: { status: true, _count: { select: { evidence: true } } },
    });
    if (!item) return null;

    const next = resolveAutoTaskStatus({
      taskStatus: task.status,
      itemStatus: item.status,
      hasEvidence: item._count.evidence > 0,
    });
    if (!next || next === task.status) return null;

    await prisma.remediationTask.update({
      where: { id: task.id },
      data: { status: next, closedAt: next === "closed" ? new Date() : null },
    });
    await writeAudit(actorId, "remediation.auto-status", task.id, {
      from: task.status,
      to: next,
    });
    return { taskId: task.id, from: task.status, to: next };
  } catch {
    return null;
  }
}
