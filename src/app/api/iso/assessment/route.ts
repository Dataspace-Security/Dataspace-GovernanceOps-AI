import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { getOrCreateIsoAssessment } from "@/lib/iso/assessment";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/**
 * Start (or resume) the org's ISO/IEC 27001 ISMS conformance assessment
 * (clauses 4–10). Returns the assessment id; the workspace renders it in place
 * under /iso/assessment.
 */
export async function POST() {
  const { user, orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json(
      {
        error:
          "ISO/IEC 27001 is not part of your plan. Add it from Frameworks.",
      },
      { status: 403 },
    );
  }

  try {
    const assessmentId = await getOrCreateIsoAssessment(orgId);
    await writeAudit(user.id, "iso.assessment.start", assessmentId, { orgId });
    return NextResponse.json({ assessmentId });
  } catch (e) {
    if (e instanceof Error && e.message === "iso-catalog-not-seeded") {
      return NextResponse.json(
        { error: "ISO 27001 catalog is not seeded. Contact support." },
        { status: 500 },
      );
    }
    throw e;
import { hasPlanFeature } from "@/lib/billing";
  }
}
