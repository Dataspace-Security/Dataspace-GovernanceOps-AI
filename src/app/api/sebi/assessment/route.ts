import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { getOrCreateSebiAssessment } from "@/lib/sebi/assessment";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/**
 * Start (or resume) the org's SEBI CSCRF assessment, scoped + graded by the
 * org's SebiProfile category. Returns the assessment id to navigate to.
 */
export async function POST() {
  const { user, orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan. Add it from Frameworks." },
      { status: 403 },
    );
  }

  try {
    const assessmentId = await getOrCreateSebiAssessment(orgId);
    await writeAudit(user.id, "sebi.assessment.start", assessmentId, { orgId });
    return NextResponse.json({ assessmentId });
  } catch (e) {
    if (e instanceof Error && e.message === "sebi-profile-required") {
      return NextResponse.json(
        { error: "Complete your SEBI RE profile first." },
        { status: 409 },
      );
    }
    if (e instanceof Error && e.message === "sebi-catalog-not-seeded") {
      return NextResponse.json(
        { error: "SEBI CSCRF catalog is not seeded. Contact support." },
        { status: 500 },
      );
    }
    throw e;
import { hasPlanFeature } from "@/lib/billing";
  }
}
