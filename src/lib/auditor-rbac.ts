import type { Role } from "@prisma/client";

// Pure external-auditor RBAC (no DB/auth imports) so it's unit-testable in
// isolation, mirroring consultant-rbac.ts. The external auditor is a read-only,
// per-org role scoped to specific frameworks via AuditorScope rows.

export function isAuditor(role: Role): boolean {
  return role === "EXTERNAL_AUDITOR";
}

/**
 * Read authorization: an external auditor may view a framework's controls /
 * gaps / evidence only (a) within their own org and (b) for a framework they've
 * been scoped to. Super Admin bypasses for support. Every other role is denied
 * (members reach controls through the normal workspace, not this portal).
 */
export function canAuditFramework(
  role: Role,
  userOrgId: string | null | undefined,
  scopedFrameworks: string[],
  targetOrgId: string,
  framework: string,
): boolean {
  if (role === "SUPER_ADMIN") return true;
  if (role !== "EXTERNAL_AUDITOR") return false;
  if (!userOrgId || userOrgId !== targetOrgId) return false;
  return scopedFrameworks.includes(framework);
}

/**
 * Findings write authorization: the sole intentional write path for an auditor.
 * Only the authoring auditor may create/edit/delete their own finding (Super
 * Admin bypasses). Combined with canAuditFramework() at the API layer, this
 * keeps a finding scoped to (author, org, framework).
 */
export function canManageFinding(
  role: Role,
  userId: string,
  findingAuthorId: string,
): boolean {
  if (role === "SUPER_ADMIN") return true;
  if (role !== "EXTERNAL_AUDITOR") return false;
  return userId === findingAuthorId;
}
