import { NextResponse } from "next/server";
import { requireRole, ForbiddenError } from "@/lib/session";
import { getOrgPlan } from "@/lib/billing";

/** Current plan + features + seats for the org. */
export async function GET() {
  let user;
  try {
    user = await requireRole("ADMIN");
  } catch (e) {
    if (e instanceof ForbiddenError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw e;
  }
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }
  const plan = await getOrgPlan(user.orgId);
  return NextResponse.json(plan);
}
