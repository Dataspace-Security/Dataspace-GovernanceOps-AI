import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { getPolicyRegister } from "@/lib/sebi/policy-register";

export const dynamic = "force-dynamic";

/** The SEBI CSCRF policy register: canonical catalog ⨝ this org's documents. */
export async function GET() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }
  const register = await getPolicyRegister(orgId);
  return NextResponse.json(register);
import { hasPlanFeature } from "@/lib/billing";
}
