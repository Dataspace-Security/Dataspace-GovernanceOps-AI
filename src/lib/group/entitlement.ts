import { getOrgPlan } from "@/lib/billing";

/**
 * Option B — Multi-entity / Group add-on gating. The `managedEntities` plan
 * feature meters how many franchise sub-tenant orgs a brand's designated DPO may
 * oversee from the Group cockpit, mirroring `maxClients` for consultants.
 */

/** The brand org's franchise-entity cap (0 = group oversight disabled). */
export async function managedEntityCap(orgId: string): Promise<number> {
  const plan = await getOrgPlan(orgId);
  const raw = plan.features?.managedEntities;
  return typeof raw === "number" && raw > 0 ? Math.floor(raw) : 0;
}

/** Pure: whether a resolved cap unlocks any group oversight. */
export const hasGroupOversight = (cap: number): boolean => cap > 0;
