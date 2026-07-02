import { getCurrentUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import type { Role } from "@prisma/client";

/** Resolves the current admin user or returns a 4xx reason. */
export async function requireAdminApi(min: Role = "ADMIN") {
  const user = await getCurrentUser();
  if (!user) return { error: "Unauthorized", status: 401 as const };
  if (!hasRole(user.role, min)) {
    return { error: "Forbidden", status: 403 as const };
  }
  return { user };
}

export function isSuper(role: Role) {
  return role === "SUPER_ADMIN";
}
