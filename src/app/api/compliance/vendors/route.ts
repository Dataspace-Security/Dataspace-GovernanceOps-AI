import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGovernance } from "@/lib/compliance/governanceGate";
import { vendorRisk } from "@/lib/governance";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(1).max(200),
  type: z.string().max(60).optional(),
  processesPII: z.boolean().default(false),
  dpaSigned: z.boolean().default(false),
  securityAssessed: z.boolean().default(false),
  dataLocation: z.string().max(120).optional(),
});

/** List vendors for the org (with derived risk). */
export async function GET() {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const vendors = await prisma.vendor.findMany({
    where: { orgId: g.orgId },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ vendors });
}

/** Create a vendor; risk auto-rated. */
export async function POST(req: Request) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const d = parsed.data;
  const vendor = await prisma.vendor.create({
    data: {
      orgId: g.orgId,
      name: d.name,
      type: d.type ?? null,
      processesPII: d.processesPII,
      dpaSigned: d.dpaSigned,
      securityAssessed: d.securityAssessed,
      dataLocation: d.dataLocation ?? null,
      riskRating: vendorRisk(d),
    },
  });
  await writeAudit(g.user.id, "governance.vendor.create", vendor.id, {
    orgId: g.orgId,
  });
  return NextResponse.json({ vendor });
}
