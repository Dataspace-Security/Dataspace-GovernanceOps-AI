import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireConsultant } from "@/lib/consultant";
import { canAccessClient } from "@/lib/consultant-rbac";
import { createAssessment } from "@/lib/compliance/engine";
import { getOrCreateSebiAssessment } from "@/lib/sebi/assessment";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  framework: z.enum(["dpdp", "sebi_cscrf"]).default("dpdp"),
  name: z.string().max(200).optional(),
  industrySector: z.string().max(120).default("Financial services"),
  customerType: z.enum(["B2C", "B2B", "both"]).default("both"),
  rbiRegulated: z.boolean().default(false),
  sebiRegulated: z.boolean().default(false),
  usesProcessors: z.boolean().default(true),
  crossBorder: z.boolean().default(false),
  processesChildren: z.boolean().default(false),
  processesEmployees: z.boolean().default(true),
  likelySDF: z.boolean().default(false),
});

/** Consultant runs an assessment for a client org (engagement-checked). */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ orgId: string }> },
) {
  const user = await requireConsultant();
  const { orgId } = await params;

  const ids =
    user.role === "SUPER_ADMIN"
      ? [orgId]
      : (
          await prisma.clientEngagement.findMany({
            where: { consultantUserId: user.id },
            select: { clientOrgId: true },
          })
        ).map((e) => e.clientOrgId);
  if (!canAccessClient(user.role, ids, orgId)) {
    return NextResponse.json({ error: "No engagement" }, { status: 403 });
  }

  const parsed = schema.safeParse((await req.json().catch(() => ({}))) ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const d = parsed.data;

  // SEBI path: the client must be SEBI-entitled and have an RE profile (its
  // category drives graded scoping). The SEBI assessment is profile-driven.
  if (d.framework === "sebi_cscrf") {
    if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
      return NextResponse.json(
        { error: "Assign SEBI CSCRF to this client first." },
        { status: 403 },
      );
    }
    const sebiProfile = await prisma.sebiProfile.findUnique({
      where: { orgId },
      select: { id: true },
    });
    if (!sebiProfile) {
      return NextResponse.json(
        { error: "Set the client's SEBI RE profile first." },
        { status: 422 },
      );
    }
    const assessmentId = await getOrCreateSebiAssessment(orgId);
    await writeAudit(user.id, "consultant.assess", assessmentId, {
      orgId,
      framework: "sebi_cscrf",
    });
    return NextResponse.json({ assessmentId });
  }

  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    select: { name: true },
  });
  const profile = await prisma.companyProfile.create({
    data: {
      orgId,
      name: d.name ?? org?.name ?? "Client",
      industrySector: d.industrySector,
      customerType: d.customerType,
      dataSubjectCategories: ["Customers", "Employees"],
      rbiRegulated: d.rbiRegulated,
      sebiRegulated: d.sebiRegulated,
      usesProcessors: d.usesProcessors,
      crossBorder: d.crossBorder,
      processesChildren: d.processesChildren,
      processesEmployees: d.processesEmployees,
      likelySDF: d.likelySDF,
    },
  });
  const assessmentId = await createAssessment(orgId, profile.id, ["dpdp"], {
    departments: [],
    dataCategories: [],
    processingActivities: [],
    thirdPartyTypes: [],
  });
  await writeAudit(user.id, "consultant.assess", assessmentId, {
    orgId,
    framework: "dpdp",
  });
  return NextResponse.json({ assessmentId });
}
