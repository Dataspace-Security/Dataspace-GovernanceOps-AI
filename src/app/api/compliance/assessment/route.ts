import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/security";
import { requireOrg } from "@/lib/compliance/tenant";
import { createAssessment } from "@/lib/compliance/engine";
import { canCreateAssessment } from "@/lib/billing";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  profileId: z.string().min(1),
  frameworkIds: z.array(z.string().min(1)).min(1).default(["dpdp"]),
  scope: z
    .object({
      departments: z.array(z.string()).default([]),
      dataCategories: z.array(z.string()).default([]),
      processingActivities: z.array(z.string()).default([]),
      thirdPartyTypes: z.array(z.string()).default([]),
    })
    .default({
      departments: [],
      dataCategories: [],
      processingActivities: [],
      thirdPartyTypes: [],
    }),
});

/** Classify + run rule engine + create the assessment and its items. */
export async function POST(req: Request) {
  await requireRole("ADMIN");
  const { user, orgId } = await requireOrg();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { profileId, frameworkIds, scope } = parsed.data;

  // Plan gate: Free plan allows a limited number of assessments.
  const quota = await canCreateAssessment(orgId);
  if (!quota.ok) {
    return NextResponse.json(
      {
        error: `Your plan allows ${quota.limit} assessment(s). Upgrade for unlimited assessments.`,
        upgradeTo: quota.upgradeTo,
      },
      { status: 503 },
    );
  }

  try {
    const assessmentId = await createAssessment(
      orgId,
      profileId,
      frameworkIds,
      scope,
    );
    await writeAudit(user.id, "compliance.assessment.create", assessmentId, {
      orgId,
      frameworkIds,
    });
    return NextResponse.json({ assessmentId });
  } catch (e) {
    if (e instanceof Error && e.message === "profile-not-found") {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }
    throw e;
import { hasPlanFeature } from "@/lib/billing";
  }
}
