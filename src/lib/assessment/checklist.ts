// Compliance checklist generator — pure functions, no DB/network dependencies.

export type ChecklistSeverity = "critical" | "high" | "medium" | "low";
export type ChecklistStatus = "pending" | "passed" | "failed" | "na";

export interface CheckpointDefinition {
  id: string;
  category: string;
  severity: ChecklistSeverity;
  title: string;
  description: string;
  appliesTo: {
    departments?: string[];
    dataCategories?: string[];
    processingActivities?: string[];
    thirdPartyTypes?: string[];
    frameworks?: string[];
  };
  guidance?: string;
}

export interface ChecklistItem {
  checkpointId: string;
  category: string;
  severity: ChecklistSeverity;
  title: string;
  description: string;
  status: ChecklistStatus;
  guidance?: string;
}

export interface ChecklistResult {
  items: ChecklistItem[];
  totalCount: number;
  bySeverity: Record<ChecklistSeverity, number>;
  byCategory: Record<string, number>;
  completionPercentage: number;
}

// ---------------------------------------------------------------------------
// Checkpoint definitions — exactly 25 checkpoints across 10 categories
// ---------------------------------------------------------------------------

export const CHECKPOINTS: readonly CheckpointDefinition[] = [
  // data-governance (3)
  {
    id: "dg-001",
    category: "data-governance",
    severity: "critical",
    title: "Data Governance Policy",
    description:
      "A formal, approved data governance policy must be documented, communicated, and enforced across the organization.",
    appliesTo: {
      departments: ["Engineering", "Legal", "Operations"],
      frameworks: ["DPDP", "GDPR", "ISO27001"],
    },
    guidance:
      "Policy should be reviewed annually and signed off by senior leadership (CIO/CDO or equivalent).",
  },
  {
    id: "dg-002",
    category: "data-governance",
    severity: "high",
    title: "Data Classification",
    description:
      "All data assets must be classified by sensitivity (public, internal, confidential, restricted).",
    appliesTo: {
      departments: ["Engineering", "Legal", "Operations"],
      dataCategories: ["personal_data", "financial_data"],
      frameworks: ["DPDP", "GDPR"],
    },
    guidance:
      "Use a tiered classification scheme aligned with industry standards (e.g., DAMA-DMBOK).",
  },
  {
    id: "dg-003",
    category: "data-governance",
    severity: "medium",
    title: "Data Owner Assignment",
    description:
      "Every data domain must have a designated Data Owner accountable for its quality, security, and lifecycle.",
    appliesTo: {
      departments: ["Engineering", "Legal", "Finance"],
      frameworks: ["ISO27001", "SOC2"],
    },
    guidance:
      "Data Owner should be a senior stakeholder, not purely a technical role.",
  },

  // access-control (3)
  {
    id: "ac-001",
    category: "access-control",
    severity: "critical",
    title: "Role-Based Access Control (RBAC)",
    description:
      "Access to data assets must be governed by roles with least-privilege permissions, not ad-hoc grants.",
    appliesTo: {
      departments: ["Engineering", "Operations"],
      frameworks: ["ISO27001", "SOC2", "GDPR"],
    },
  },
  {
    id: "ac-002",
    category: "access-control",
    severity: "critical",
    title: "Least Privilege Enforcement",
    description:
      "Users and services must have only the minimum permissions required to fulfil their role.",
    appliesTo: {
      departments: ["Engineering", "Operations"],
      frameworks: ["ISO27001", "SOC2"],
    },
    guidance:
      "Implement periodic privilege reviews and automated over-provisioning alerts.",
  },
  {
    id: "ac-003",
    category: "access-control",
    severity: "high",
    title: "Multi-Factor Authentication",
    description:
      "MFA must be enforced for all privileged accounts and for access to systems handling sensitive personal data.",
    appliesTo: {
      departments: ["Engineering", "HR"],
      dataCategories: ["personal_data"],
      frameworks: ["GDPR", "DPDP", "ISO27001", "SOC2"],
    },
  },

  // encryption (3)
  {
    id: "en-001",
    category: "encryption",
    severity: "critical",
    title: "Encryption at Rest",
    description:
      "All sensitive personal and financial data must be encrypted at rest using approved algorithms (AES-256 or equivalent).",
    appliesTo: {
      departments: ["Engineering", "Finance"],
      dataCategories: ["personal_data", "financial_data"],
      frameworks: ["GDPR", "DPDP", "ISO27001", "SOC2"],
    },
    guidance: "Key rotation interval must not exceed 365 days.",
  },
  {
    id: "en-002",
    category: "encryption",
    severity: "critical",
    title: "Encryption in Transit",
    description:
      "All data transmitted over networks must use TLS 1.2 or higher. Internal service communication must be encrypted.",
    appliesTo: {
      departments: ["Engineering"],
      processingActivities: ["data_sharing"],
      frameworks: ["ISO27001", "SOC2"],
    },
  },
  {
    id: "en-003",
    category: "encryption",
    severity: "high",
    title: "Key Management",
    description:
      "Encryption keys must be managed through a dedicated secrets management solution with separation of duties.",
    appliesTo: {
      departments: ["Engineering"],
      dataCategories: [
        "personal_data",
        "financial_data",
        "biometric",
        "health_data",
      ],
      frameworks: ["ISO27001", "SOC2"],
    },
    guidance:
      "Use hardware security modules (HSMs) or cloud KMS for production keys.",
  },

  // vendor-management (2)
  {
    id: "vm-001",
    category: "vendor-management",
    severity: "critical",
    title: "Vendor Due Diligence",
    description:
      "Security and privacy due diligence must be conducted before onboarding any vendor processing personal or sensitive data.",
    appliesTo: {
      departments: ["Legal", "Engineering"],
      processingActivities: ["vendor_management"],
      frameworks: ["GDPR", "DPDP", "ISO27001"],
    },
  },
  {
    id: "vm-002",
    category: "vendor-management",
    severity: "high",
    title: "Data Processing Agreement (DPA) with Vendors",
    description:
      "DPAs must be executed with all third-party processors handling personal data, specifying purpose, duration, and data subject rights.",
    appliesTo: {
      departments: ["Legal"],
      processingActivities: ["vendor_management"],
      dataCategories: ["personal_data"],
      frameworks: ["GDPR", "DPDP"],
    },
    guidance:
      "DPA clauses should mirror controller-processor obligations under applicable law.",
  },

  // dpia (3)
  {
    id: "dpia-001",
    category: "dpia",
    severity: "critical",
    title: "DPIA for High-Risk Processing",
    description:
      "A Data Protection Impact Assessment must be completed before initiating any high-risk processing activity.",
    appliesTo: {
      departments: ["Legal", "Engineering", "Marketing"],
      dataCategories: ["personal_data", "biometric", "health_data"],
      processingActivities: ["automated_decision_making"],
      frameworks: ["GDPR", "DPDP"],
    },
    guidance: "Consult the DPO before and during the DPIA process.",
  },
  {
    id: "dpia-002",
    category: "dpia",
    severity: "high",
    title: "Risk Mitigation Plans",
    description:
      "Risks identified in a DPIA must have documented mitigation plans with owners and target dates.",
    appliesTo: {
      departments: ["Legal", "Engineering", "Operations"],
      frameworks: ["GDPR", "DPDP", "ISO27001"],
    },
  },
  {
    id: "dpia-003",
    category: "dpia",
    severity: "medium",
    title: "Automated Decision-Making Review",
    description:
      "Processing involving automated decision-making with legal effects must be reviewed for fairness and explainability.",
    appliesTo: {
      departments: ["Engineering", "Legal"],
      processingActivities: ["automated_decision_making"],
      frameworks: ["GDPR", "DPDP"],
    },
  },

  // retention (2)
  {
    id: "rt-001",
    category: "retention",
    severity: "high",
    title: "Retention Policy",
    description:
      "A documented data retention policy defining retention periods by data type and legal basis must exist.",
    appliesTo: {
      departments: ["Legal", "HR", "Finance", "Operations"],
      dataCategories: ["personal_data", "financial_data"],
      frameworks: ["GDPR", "DPDP", "ISO27001"],
    },
  },
  {
    id: "rt-002",
    category: "retention",
    severity: "high",
    title: "Automated Deletion",
    description:
      "Systems must automatically purge data past its retention period unless a legal hold is active.",
    appliesTo: {
      departments: ["Engineering", "Operations"],
      dataCategories: ["personal_data"],
      frameworks: ["GDPR", "DPDP"],
    },
  },

  // breach-notification (3)
  {
    id: "bn-001",
    category: "breach-notification",
    severity: "critical",
    title: "Breach Response Plan",
    description:
      "A documented incident response plan for personal data breaches must be maintained and tested.",
    appliesTo: {
      departments: ["Legal", "Engineering", "Operations"],
      dataCategories: ["personal_data"],
      frameworks: ["GDPR", "DPDP", "ISO27001"],
    },
  },
  {
    id: "bn-002",
    category: "breach-notification",
    severity: "critical",
    title: "72-Hour Notification Procedure",
    description:
      "Procedures must ensure the regulator is notified within 72 hours of becoming aware of a personal data breach.",
    appliesTo: {
      departments: ["Legal", "Operations"],
      dataCategories: ["personal_data"],
      frameworks: ["GDPR", "DPDP"],
    },
    guidance:
      "The internal clock starts when a DPO or designated Incident Commander is first made aware.",
  },
  {
    id: "bn-003",
    category: "breach-notification",
    severity: "high",
    title: "Breach Logging",
    description:
      "All personal data breaches must be logged with details of the breach, affected data subjects, and remedial actions.",
    appliesTo: {
      departments: ["Legal", "Operations"],
      dataCategories: ["personal_data"],
      frameworks: ["GDPR", "DPDP", "ISO27001"],
    },
  },

  // dpo (2)
  {
    id: "dpo-001",
    category: "dpo",
    severity: "critical",
    title: "DPO Designation",
    description:
      "A Data Protection Officer must be designated where required by applicable law or regulation.",
    appliesTo: {
      departments: ["Legal", "HR"],
      processingActivities: ["automated_decision_making"],
      dataCategories: ["personal_data"],
      frameworks: ["GDPR", "DPDP"],
    },
  },
  {
    id: "dpo-002",
    category: "dpo",
    severity: "high",
    title: "DPO Independence",
    description:
      "The DPO must operate independently with no conflicting duties or tasks that could influence their judgment.",
    appliesTo: {
      departments: ["Legal", "HR"],
      frameworks: ["GDPR", "DPDP"],
    },
  },

  // records-of-processing (2)
  {
    id: "ropa-001",
    category: "records-of-processing",
    severity: "high",
    title: "RoPA Maintenance",
    description:
      "A Record of Processing Activities must be maintained documenting all personal data processing operations.",
    appliesTo: {
      departments: ["Legal", "Engineering", "HR", "Marketing"],
      dataCategories: ["personal_data"],
      frameworks: ["GDPR", "DPDP"],
    },
  },
  {
    id: "ropa-002",
    category: "records-of-processing",
    severity: "medium",
    title: "RoPA Accuracy",
    description:
      "The RoPA must accurately reflect actual processing activities, including data flows and third-party recipients.",
    appliesTo: {
      departments: ["Legal", "Engineering"],
      frameworks: ["GDPR", "DPDP", "ISO27001"],
    },
  },

  // cross-border (2)
  {
    id: "cb-001",
    category: "cross-border",
    severity: "critical",
    title: "Transfer Mechanisms",
    description:
      "Cross-border data transfers must use a recognized transfer mechanism under applicable law.",
    appliesTo: {
      departments: ["Legal", "Engineering", "Operations"],
      processingActivities: ["cross_border_transfer"],
      frameworks: ["GDPR", "DPDP"],
    },
    guidance:
      "Mechanisms include SCCs, BCRs, adequacy decisions, or derogations where applicable.",
  },
  {
    id: "cb-002",
    category: "cross-border",
    severity: "high",
    title: "Adequacy Assessment",
    description:
      "Before transferring personal data to a new jurisdiction, an adequacy assessment must be completed.",
    appliesTo: {
      departments: ["Legal", "Engineering"],
      processingActivities: ["cross_border_transfer"],
      frameworks: ["GDPR", "DPDP"],
    },
  },
];

// ---------------------------------------------------------------------------
// Core functions
// ---------------------------------------------------------------------------

/**
 * Determine whether a checkpoint is applicable given the assessment scope.
 *
 * Rule: A checkpoint applies if ANY of its appliesTo fields contains a value
 * that matches the scope, OR if any of its frameworks match the frameworkIds.
 */
export function isCheckpointApplicable(
  checkpoint: CheckpointDefinition,
  scope: {
    departments?: string[];
    dataCategories?: string[];
    processingActivities?: string[];
    thirdPartyTypes?: string[];
  },
  frameworkIds: string[],
): boolean {
  const hasScope =
    scope.departments?.length ||
    scope.dataCategories?.length ||
    scope.processingActivities?.length ||
    scope.thirdPartyTypes?.length;
  const hasFrameworks = frameworkIds.length > 0;

  // No filters at all — everything applies.
  if (!hasScope && !hasFrameworks) {
    return true;
  }

  const scopeMatch = appliesToMatch(checkpoint, scope);
  const frameworkMatch =
    hasFrameworks &&
    checkpoint.appliesTo.frameworks &&
    checkpoint.appliesTo.frameworks.some((f) =>
      frameworkIds.some((fid) => fid.toLowerCase() === f.toLowerCase()),
    );

  // No filters at all — everything applies.
  if (!hasScope && !hasFrameworks) {
    return true;
  }

  // When both scope and framework filters are active, use AND logic
  // (framework narrows the results). When only one filter is active,
  // use that single match.
  if (hasScope && hasFrameworks) return Boolean(scopeMatch && frameworkMatch);
  if (hasScope) return Boolean(scopeMatch);
  if (hasFrameworks) return Boolean(frameworkMatch);

  return false;
}

/**
 * Returns true if the checkpoint's appliesTo matches the given scope
 * via OR logic across all scope fields (any overlap in any field).
 */
function appliesToMatch(
  checkpoint: CheckpointDefinition,
  scope: {
    departments?: string[];
    dataCategories?: string[];
    processingActivities?: string[];
    thirdPartyTypes?: string[];
  },
): boolean {
  const hasScope =
    scope.departments?.length ||
    scope.dataCategories?.length ||
    scope.processingActivities?.length ||
    scope.thirdPartyTypes?.length;

  if (!hasScope) return true;

  if (
    scope.departments &&
    scope.departments.length > 0 &&
    checkpoint.appliesTo.departments &&
    checkpoint.appliesTo.departments.some((d) =>
      scope.departments!.some((s) => s.toLowerCase() === d.toLowerCase()),
    )
  ) {
    return true;
  }
  if (
    scope.dataCategories &&
    scope.dataCategories.length > 0 &&
    checkpoint.appliesTo.dataCategories &&
    checkpoint.appliesTo.dataCategories.some((d) =>
      scope.dataCategories!.some((s) => s.toLowerCase() === d.toLowerCase()),
    )
  ) {
    return true;
  }
  if (
    scope.processingActivities &&
    scope.processingActivities.length > 0 &&
    checkpoint.appliesTo.processingActivities &&
    checkpoint.appliesTo.processingActivities.some((a) =>
      scope.processingActivities!.some(
        (s) => s.toLowerCase() === a.toLowerCase(),
      ),
    )
  ) {
    return true;
  }
  if (
    scope.thirdPartyTypes &&
    scope.thirdPartyTypes.length > 0 &&
    checkpoint.appliesTo.thirdPartyTypes &&
    checkpoint.appliesTo.thirdPartyTypes.some((t) =>
      scope.thirdPartyTypes!.some((s) => s.toLowerCase() === t.toLowerCase()),
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Generate a ChecklistResult from the given scope.
 * Items default to "pending" status.
 */
export function generateChecklist(
  scope: {
    departments?: string[];
    dataCategories?: string[];
    processingActivities?: string[];
    thirdPartyTypes?: string[];
  } = {},
  frameworkIds: string[] = [],
): ChecklistResult {
  const filtered = CHECKPOINTS.filter((cp) =>
    isCheckpointApplicable(cp, scope, frameworkIds),
  );

  const items: ChecklistItem[] = filtered.map((cp) => ({
    checkpointId: cp.id,
    category: cp.category,
    severity: cp.severity,
    title: cp.title,
    description: cp.description,
    status: "pending" as ChecklistStatus,
    guidance: cp.guidance,
  }));

  return buildResult(items);
}

/**
 * Build a ChecklistResult from ChecklistItem[].
 */
export function buildResult(items: ChecklistItem[]): ChecklistResult {
  const bySeverity: Record<ChecklistSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  const byCategory: Record<string, number> = {};

  for (const item of items) {
    bySeverity[item.severity]++;
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
  }

  return {
    items,
    totalCount: items.length,
    bySeverity,
    byCategory,
    completionPercentage: computeCompletionPercentage(items),
  };
}

/**
 * Compute completion percentage: (answered) / total * 100.
 * Answered = status is "passed", "failed", or "na".
 * Returns 0 when total is 0.
 */
export function computeCompletionPercentage(items: ChecklistItem[]): number {
  const total = items.length;
  if (total === 0) return 0;
  const completed = items.filter((i) => i.status !== "pending").length;
  return Math.round((completed / total) * 100);
}

/**
 * Update a single checklist item's status. Returns a new array (immutable).
 */
export function updateChecklistItem(
  items: ChecklistItem[],
  checkpointId: string,
  status: ChecklistStatus,
): ChecklistItem[] {
  return items.map((item) =>
    item.checkpointId === checkpointId ? { ...item, status } : item,
  );
}
