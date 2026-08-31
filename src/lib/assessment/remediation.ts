// Remediation scoring, prioritization, and overdue detection.

export type RemediationPriority = "critical" | "high" | "medium" | "low";

export type RemediationStatus =
  "pending" | "in_progress" | "completed" | "overdue";

export interface RemediationItem {
  id: string;
  title: string;
  description: string;
  priority: RemediationPriority;
  status: RemediationStatus;
  dueDate: Date | null;
  effort: number; // story points
  linkedRiskId?: string;
  category: string;
  assignee?: string;
  createdAt: Date;
}

export interface RemediationScore {
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  overdue: number;
  completionPercentage: number;
  totalEffort: number;
  completedEffort: number;
  byPriority: Record<RemediationPriority, number>;
  byCategory: Record<string, number>;
  criticalRemaining: number;
  nextDeadline: Date | null;
}

export interface PrioritizedRemediation extends RemediationItem {
  score: number;
}

const PRIORITY_WEIGHT: Record<RemediationPriority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

/**
 * Find items whose dueDate is in the past and that haven't been completed yet.
 */
export function detectOverdue(
  items: RemediationItem[],
  now: Date = new Date(),
): RemediationItem[] {
  return items.filter(
    (item) =>
      item.status !== "completed" &&
      item.dueDate !== null &&
      item.dueDate < now,
  );
}

/**
 * Aggregate counters and ratios for a set of remediation items.
 */
export function scoreRemediation(
  items: RemediationItem[],
  now: Date = new Date(),
): RemediationScore {
  const total = items.length;

  const completed = items.filter((i) => i.status === "completed").length;
  const inProgress = items.filter((i) => i.status === "in_progress").length;
  const pending = items.filter((i) => i.status === "pending").length;
  const overdue = detectOverdue(items, now).length;

  const completionPercentage = total > 0 ? (completed / total) * 100 : 0;

  const totalEffort = items.reduce((sum, i) => sum + i.effort, 0);
  const completedEffort = items
    .filter((i) => i.status === "completed")
    .reduce((sum, i) => sum + i.effort, 0);

  const byPriority: Record<RemediationPriority, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  for (const item of items) {
    byPriority[item.priority]++;
  }

  const byCategory: Record<string, number> = {};
  for (const item of items) {
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
  }

  const criticalRemaining = items.filter(
    (i) => i.priority === "critical" && i.status !== "completed",
  ).length;

  const nonCompleted = items.filter(
    (i) => i.status !== "completed" && i.dueDate !== null,
  );
  const nextDeadline =
    nonCompleted.length > 0
      ? new Date(Math.min(...nonCompleted.map((i) => i.dueDate!.getTime())))
      : null;

  return {
    total,
    completed,
    inProgress,
    pending,
    overdue,
    completionPercentage,
    totalEffort,
    completedEffort,
    byPriority,
    byCategory,
    criticalRemaining,
    nextDeadline,
  };
}

/**
 * Sort remediation items so the team knows what to tackle first.
 * Priority weight first, then earliest due date, then highest effort.
 *
 * Score = priorityWeight * 10000 + daysUntilDue
 *   - negative for overdue
 *   - very large for null dueDate (pushed to end)
 */
export function prioritizeRemediation(
  items: RemediationItem[],
  now: Date = new Date(),
): PrioritizedRemediation[] {
  const nowTime = now.getTime();

  const scored: PrioritizedRemediation[] = items.map((item) => {
    const priorityWeight = PRIORITY_WEIGHT[item.priority];

    let daysUntilDue: number;
    if (item.dueDate === null) {
      daysUntilDue = 99999;
    } else {
      const diffMs = item.dueDate.getTime() - nowTime;
      daysUntilDue = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    }

    const score = priorityWeight * 10000 + daysUntilDue;

    return {
      ...item,
      score,
    };
  });

  scored.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;

    // Tie-break: due date ascending (defined due dates before null)
    if (a.dueDate && b.dueDate) {
      const dueDiff = a.dueDate.getTime() - b.dueDate.getTime();
      if (dueDiff !== 0) return dueDiff;
    } else if (a.dueDate) {
      return -1;
    } else if (b.dueDate) {
      return 1;
    }

    // Tie-break: higher effort first
    return b.effort - a.effort;
  });

  return scored;
}
