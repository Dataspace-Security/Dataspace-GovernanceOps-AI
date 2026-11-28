import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { entitledFrameworks } from "@/lib/entitlements";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";

/**
 * GET /api/frameworks/entitled
 * Active framework keys for the current org (plan ∪ entitlements).
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!user.orgId) {
    return NextResponse.json({ frameworks: [] });
  }
  const entitled = await entitledFrameworks(user.orgId);
  const known = new Set(FRAMEWORK_PRODUCTS.map((p) => p.key));
  const frameworks = [
    ...new Set([
      ...entitled,
      ...FRAMEWORK_PRODUCTS.filter((p) => p.planGranted).map((p) => p.key),
    ]),
  ].filter((k) => known.has(k));
  return NextResponse.json({ frameworks });
import { hasPlanFeature } from "@/lib/billing";
}
