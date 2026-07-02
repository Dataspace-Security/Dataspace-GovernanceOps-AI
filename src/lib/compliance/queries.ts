import { prisma } from "@/lib/prisma";
import { buildActionPlan } from "@/lib/assessment";
import { loadEngineControls } from "./engine";
import type { EngineItem } from "@/lib/assessment";
import { computeBlocked } from "@/lib/assessment";

/** Full assessment for the owning org, or null. Items grouped by control. */
export async function getAssessmentForOrg(id: string, orgId: string) {
  const assessment = await prisma.assessment.findFirst({
    where: { id, orgId },
    include: {
      classification: true,
      scope: true,
      companyProfile: true,
      frameworkScores: { include: { framework: true } },
      items: {
        orderBy: { order: "asc" },
        include: {
          control: {
            include: {
              mappings: { select: { reference: true, penaltyExposure: true } },
            },
          },
          question: true,
          evidence: { orderBy: { uploadedAt: "desc" } },
        },
      },
    },
  });
  return assessment;
}

export type AssessmentForOrg = NonNullable<
  Awaited<ReturnType<typeof getAssessmentForOrg>>
>;

/** Group an assessment's items by their universal control. */
export function groupByControl(assessment: AssessmentForOrg) {
  const groups = new Map<
    string,
    {
      control: AssessmentForOrg["items"][number]["control"];
      items: AssessmentForOrg["items"];
    }
  >();
  for (const item of assessment.items) {
    const g = groups.get(item.universalControlId) ?? {
      control: item.control,
      items: [],
    };
    g.items.push(item);
    groups.set(item.universalControlId, g);
  }
  // Preserve control category + code ordering.
  return [...groups.values()].sort((a, b) =>
    a.control.code.localeCompare(b.control.code),
  );
}

/** Blocked status (and blocking prereq codes) per control for a loaded assessment. */
export async function getBlockedMap(assessment: AssessmentForOrg) {
  const controlIds = new Set(assessment.items.map((i) => i.universalControlId));
  const controls = (await loadEngineControls()).filter((c) =>
    controlIds.has(c.id),
  );
  const items: EngineItem[] = assessment.items.map((i) => ({
    controlId: i.universalControlId,
    status: i.status,
    applicable: i.applicable,
  }));
  return computeBlocked(controls, items);
}

/** Build the rule-based action plan, marking entries already accepted as tasks. */
export async function getActionPlan(assessmentId: string) {
  const dbItems = await prisma.assessmentItem.findMany({
    where: { assessmentId },
    select: { universalControlId: true, status: true, applicable: true },
  });
  const controlIds = [...new Set(dbItems.map((i) => i.universalControlId))];
  const controls = (await loadEngineControls()).filter((c) =>
    controlIds.includes(c.id),
  );
  const items: EngineItem[] = dbItems.map((i) => ({
    controlId: i.universalControlId,
    status: i.status,
    applicable: i.applicable,
  }));
  const blocked = computeBlocked(controls, items);
  const plan = buildActionPlan(controls, items, blocked);

  // Which controls already have an accepted remediation task?
  const acceptedTasks = await prisma.remediationTask.findMany({
    where: { item: { assessmentId } },
    select: { item: { select: { universalControlId: true } } },
  });
  const acceptedControlIds = new Set(
    acceptedTasks.map((t) => t.item.universalControlId),
  );

  return plan.map((e) => ({
    ...e,
    accepted: acceptedControlIds.has(e.controlId),
  }));
}
