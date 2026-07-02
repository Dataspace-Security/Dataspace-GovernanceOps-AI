import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { evaluateStoreScope, type StoreScope } from "./scope-rules";

export { evaluateStoreScope, assertSameStore } from "./scope-rules";
export type { StoreScope } from "./scope-rules";

/**
 * Resolve the signed-in store manager's scope (or an error tuple). Wires the
 * pure `evaluateStoreScope` rules to the session + DB. See ./scope-rules.ts.
 */
export async function requireStoreScope(): Promise<
  StoreScope & { userId: string }
> {
  const user = await requireUser();
  const db = await prisma.user.findUnique({
    where: { id: user.id },
    select: { orgId: true, storeLocationId: true },
  });
  const scope = evaluateStoreScope(user.role, db?.orgId, db?.storeLocationId);
  return { ...scope, userId: user.id };
}
