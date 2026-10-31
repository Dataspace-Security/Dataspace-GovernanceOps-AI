// Pure Management-Review (clause 9.3) lib — the required input checklist +
// completeness/open-action rollups. No DB/auth imports.

// The clause 9.3 management-review inputs an auditor expects to see covered.
export const MR_INPUTS = [
  { key: "prior_actions", label: "Status of actions from previous reviews" },
  { key: "external_internal", label: "Changes in external & internal issues" },
  { key: "nonconformities", label: "Nonconformities & corrective actions" },
  { key: "monitoring", label: "Monitoring & measurement results" },
  { key: "audit_results", label: "Internal/external audit results" },
  { key: "objectives", label: "Fulfilment of information security objectives" },
  { key: "interested_parties", label: "Feedback from interested parties" },
  {
    // New in ISO/IEC 27001:2022 §9.3.2 c).
    key: "interested_party_changes",
    label: "Changes in needs & expectations of interested parties",
  },
  {
    key: "risk_status",
    label: "Risk assessment results & treatment-plan status",
  },
  { key: "improvement", label: "Opportunities for continual improvement" },
] as const;

export type MrInputKey = (typeof MR_INPUTS)[number]["key"];

/** % of the 9.3 inputs marked as covered in this review. */
export function reviewInputCompleteness(
  inputs: Record<string, boolean> | null | undefined,
): number {
  if (!inputs) return 0;
  const covered = MR_INPUTS.filter((i) => inputs[i.key]).length;
  return Math.round((covered / MR_INPUTS.length) * 100);
}

export type ReviewLite = {
  items: { kind: string; status: string }[];
};

export type ReviewRollup = {
  total: number;
  openActions: number;
  decisions: number;
};

export function reviewRollup(reviews: ReviewLite[]): ReviewRollup {
  let openActions = 0;
  let decisions = 0;
  for (const r of reviews) {
    for (const it of r.items) {
      if (it.kind === "action" && it.status !== "done") openActions++;
      if (it.kind === "decision") decisions++;
    }
  }
  return { total: reviews.length, openActions, decisions };
}
