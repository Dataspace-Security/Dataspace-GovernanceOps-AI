import { NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { getOrgPlan } from "@/lib/billing";

/** Current plan + features + seats for the org. */
export async function GET() {
  const user = await requireRole("ADMIN");
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }
  const plan = await getOrgPlan(user.orgId);
  return NextResponse.json(plan);
}
