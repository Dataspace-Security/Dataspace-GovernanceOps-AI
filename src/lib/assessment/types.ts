// Pure, framework-generic assessment engine types. Deliberately decoupled from
// Prisma so the engine stays a pure function of its inputs (unit-testable, no DB,
// no AI). The API layer maps Prisma rows ↔ these shapes.

export type FiduciaryRole =
  | "data_fiduciary"
  | "significant_data_fiduciary"
  | "data_processor"
  | "govt_entity"
  | "exempt";

export type ItemStatus = "implemented" | "partial" | "not_implemented" | "na";

export type RiskRating = "high" | "med" | "low";
export type Priority = "critical" | "high" | "med" | "low";
export type EffortLevel = "low" | "med" | "high";
export type MaturityLevel =
  "L1_ad_hoc" | "L2_developing" | "L3_managed" | "L4_measured" | "L5_optimized";

/** Normalised flags the rule engine evaluates (derived from CompanyProfile). */
export type ProfileFlags = {
  govtEntity: boolean;
  likelySDF: boolean;
  usesProcessors: boolean;
  crossBorder: boolean;
  doesMarketing: boolean;
  processesChildren: boolean;
  processesEmployees: boolean;
  rbiRegulated: boolean;
  sebiRegulated: boolean;
  irdaiRegulated: boolean;
  telecom: boolean;
  healthcare: boolean;
  customerType: "B2C" | "B2B" | "both";
};

export type ApplicabilityRule =
  { always: true } | { when: Record<string, boolean> };

/** A control as the engine needs it (framework-generic). */
export type EngineControl = {
  id: string;
  code: string;
  category: string;
  title: string;
  riskWeight: number; // 1..5
  applicabilityRules: ApplicabilityRule;
  owner?: string | null;
  /** frameworkIds this control is mapped to (the crosswalk). */
  frameworkIds: string[];
  /** control codes this control depends on (prerequisites). */
  dependsOn: string[];
};

/** A single answered checklist item (one control-question). */
export type EngineItem = {
  controlId: string;
  status: ItemStatus;
  applicable: boolean;
};

export type Classification = {
  role: FiduciaryRole;
  rationale: string;
};

export type FrameworkScore = {
  frameworkId: string;
  score: number; // 0..100
  maturityLevel: MaturityLevel;
};

export type CategoryScore = {
  category: string;
  score: number;
};

export type ScoreResult = {
  overall: number; // 0..100
  readinessScore: number; // 0..100 (== overall in Phase 1)
  maturityLevel: MaturityLevel;
  perFramework: FrameworkScore[];
  perCategory: CategoryScore[];
  applicableItems: number;
  implementedItems: number;
  openGaps: number; // not_implemented + partial (applicable)
};

export type Estimate = {
  readinessScore: number;
  effort: EffortLevel;
  estimatedDays: number;
  budgetBand: string;
};

export type ActionPlanEntry = {
  controlId: string;
  controlCode: string;
  priority: Priority;
  activity: string;
  ownerRole: string | null;
  dueInDays: number;
  blocked: boolean;
};

export type RemediationPriority = "critical" | "high" | "medium" | "low";
export type RemediationStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "overdue";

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
  score: number; // lower = higher priority
}
