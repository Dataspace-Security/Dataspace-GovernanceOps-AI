import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { listOrgConnectorEvidence } from "@/lib/connectors/queries";

export const dynamic = "force-dynamic";

/** List the org's connector-collected evidence, for attaching to ISO controls. */
export async function GET() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const items = await listOrgConnectorEvidence(orgId);
  return NextResponse.json({ items });
import { hasPlanFeature } from "@/lib/billing";
}
