import type { Role } from "@prisma/client";
import { requireApiRole } from "@/lib/session";

/**
 * Resolves the current admin user or returns a 4xx reason.
 * Delegates to the centralized requireApiRole so orgless roles are handled
 * consistently and forbidden attempts are audit-logged.
 */
export async function requireAdminApi(min: Role = "ADMIN") {
  return requireApiRole(min);
}

export function isSuper(role: Role) {
  return role === "SUPER_ADMIN";
}
