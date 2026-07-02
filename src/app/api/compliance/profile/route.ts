import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  profileId: z.string().optional(),
  name: z.string().min(1).max(200),
  industrySector: z.string().min(1).max(120),
  businessNature: z.string().max(2000).optional(),
  employeeBand: z.string().max(60).optional(),
  revenueBand: z.string().max(60).optional(),
  website: z.string().max(200).optional(),
  customerType: z.enum(["B2C", "B2B", "both"]).default("B2C"),
  dataSubjectCategories: z.array(z.string()).default([]),
  // Regulator flags
  rbiRegulated: z.boolean().default(false),
  sebiRegulated: z.boolean().default(false),
  irdaiRegulated: z.boolean().default(false),
  telecom: z.boolean().default(false),
  healthcare: z.boolean().default(false),
  govtEntity: z.boolean().default(false),
  // Rule-engine flags
  usesProcessors: z.boolean().default(false),
  crossBorder: z.boolean().default(false),
  doesMarketing: z.boolean().default(false),
  processesChildren: z.boolean().default(false),
  processesEmployees: z.boolean().default(false),
  likelySDF: z.boolean().default(false),
});

/** Upsert the company profile (tenant-scoped). */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { profileId, ...data } = parsed.data;

  let profile;
  if (profileId) {
    const existing = await prisma.companyProfile.findFirst({
      where: { id: profileId, orgId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    profile = await prisma.companyProfile.update({
      where: { id: profileId },
      data,
    });
  } else {
    profile = await prisma.companyProfile.create({ data: { ...data, orgId } });
  }

  await writeAudit(user.id, "compliance.profile.upsert", profile.id, {
    orgId,
  });
  return NextResponse.json({ profileId: profile.id });
}
