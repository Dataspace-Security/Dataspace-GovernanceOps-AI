import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";

/**
 * Resolve the org and enforce the `governance` plan feature. Returns either a
 * `{ user, orgId }` context or a ready-to-return 503 response.
 */
export async function requireGovernance(): Promise<
  | {
      ok: true;
      user: Awaited<ReturnType<typeof requireOrg>>["user"];
      orgId: string;
    }
  | { ok: false; res: NextResponse }
> {
  const { user, orgId } = await requireOrg();
  if (!(await hasPlanFeature(orgId, "governance"))) {
    return {
      ok: false,
      res: NextResponse.json(
        {
          error: "Governance modules require an upgrade.",
          upgradeTo: upgradePlanFor("governance"),
        },
        { status: 503 },
      ),
    };
  }
  return { ok: true, user, orgId };
}
