import type { Role } from "@prisma/client";

// Pure consultant RBAC (no DB/auth imports) so it's unit-testable in isolation.

export function isConsultant(role: Role): boolean {
  return role === "CONSULTANT" || role === "SUPER_ADMIN";
}

/**
 * Tenant-isolation check: a consultant may act on a client org only if they have
 * an engagement with it. Super Admin bypasses; other roles are denied.
 */
export function canAccessClient(
  role: Role,
  engagementOrgIds: string[],
  clientOrgId: string,
): boolean {
  if (role === "SUPER_ADMIN") return true;
  if (role !== "CONSULTANT") return false;
  return engagementOrgIds.includes(clientOrgId);
}

/**
 * Assessment-edit authorization (S42): who may answer controls / attach evidence
 * on an assessment. An org member of the assessment's own org, an engaged
 * consultant, or a Super Admin. Pure so it's unit-testable in isolation.
 */
export function canEditAssessment(
  role: Role,
  userOrgId: string | null | undefined,
  engagementOrgIds: string[],
  assessmentOrgId: string,
): boolean {
  if (role === "SUPER_ADMIN") return true;
  // External auditors are strictly read-only — deny even though their orgId
  // matches the assessment's org (they belong to the org being audited).
  if (role === "EXTERNAL_AUDITOR") return false;
  if (userOrgId && userOrgId === assessmentOrgId) return true;
  if (role === "CONSULTANT") return engagementOrgIds.includes(assessmentOrgId);
  return false;
}
