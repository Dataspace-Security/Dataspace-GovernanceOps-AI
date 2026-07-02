import type { Role } from "@prisma/client";

/**
 * Pure Store Manager scope rules (EN-10) — no server imports, so this is unit
 * testable in isolation. `scope.ts` wires these to the session + DB.
 */

export type StoreScope =
  | { ok: true; orgId: string; storeLocationId: string }
  | { ok: false; status: number; error: string };

/** Pure scope decision — easy to test for isolation/negative cases. */
export function evaluateStoreScope(
  role: Role,
  orgId: string | null | undefined,
  storeLocationId: string | null | undefined,
): StoreScope {
  if (role !== "STORE_MANAGER")
    return { ok: false, status: 403, error: "Not a store manager" };
  if (!orgId) return { ok: false, status: 403, error: "No organisation" };
  if (!storeLocationId)
    return { ok: false, status: 403, error: "No store assigned" };
  return { ok: true, orgId, storeLocationId };
}

/**
 * True only when the row belongs to the scoped store. Use before returning or
 * mutating any single record so a store manager can never reach another store.
 */
export function assertSameStore(
  scope: StoreScope,
  rowStoreLocationId: string | null | undefined,
): boolean {
  return (
    scope.ok &&
    !!rowStoreLocationId &&
    rowStoreLocationId === scope.storeLocationId
  );
}
