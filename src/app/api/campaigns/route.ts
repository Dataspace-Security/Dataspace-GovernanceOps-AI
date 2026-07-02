import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature } from "@/lib/billing";
import { hasRole } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { dpaStatus } from "@/lib/processor/dpa";
import { resolveCohort } from "@/lib/campaign/cohort";
import { newCampaignToken } from "@/lib/campaign/token";
import { getCampaignsBoard } from "@/lib/campaign/queries";

async function guard() {
  const { user, orgId } = await requireOrg();
  if (!hasRole(user.role, "ADMIN"))
    return {
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  if (!(await hasPlanFeature(orgId, "governance")))
    return {
      error: NextResponse.json({ error: "Upgrade required" }, { status: 403 }),
    };
  return { user, orgId };
}

/** List campaigns with per-campaign recipient rollups (Admin). */
export async function GET() {
  const g = await guard();
  if (g.error) return g.error;
  return NextResponse.json({ campaigns: await getCampaignsBoard(g.orgId) });
}

/** Create a campaign over a resolved franchise cohort (Admin, audited). */
export async function POST(req: Request) {
  const g = await guard();
  if (g.error) return g.error;
  const { user, orgId } = g;

  const body = await req.json().catch(() => ({}));
  const name =
    typeof body.name === "string" && body.name.trim()
      ? body.name.trim()
      : "DPA & attestation campaign";
  const region: string | null = body.region || null;
  const dpaStates: string[] | null = Array.isArray(body.dpaStates)
    ? body.dpaStates
    : null;
  const dueInDays = Number.isFinite(body.dueInDays)
    ? Number(body.dueInDays)
    : 14;
  const reminderEveryDays = Number.isFinite(body.reminderEveryDays)
    ? Number(body.reminderEveryDays)
    : 7;

  const now = new Date();
  const vendors = await prisma.vendor.findMany({
    where: { orgId, type: "franchise" },
    include: { dpa: { select: { status: true, expiryDate: true } } },
  });
  const stores = await prisma.storeLocation.findMany({
    where: { orgId, vendorId: { in: vendors.map((v) => v.id) } },
    select: { vendorId: true, region: true },
  });
  const regionByVendor = new Map(stores.map((s) => [s.vendorId, s.region]));
  const members = vendors.map((v) => ({
    vendorId: v.id,
    region: regionByVendor.get(v.id) ?? null,
    dpaState: dpaStatus(
      v.dpa?.status ?? "none",
      v.dpa?.expiryDate ?? null,
      now,
    ),
  }));

  const ids = resolveCohort(members, { region, dpaStates });
  if (ids.length === 0)
    return NextResponse.json(
      { error: "No franchises match this cohort." },
      { status: 400 },
    );

  const dueAt = new Date(now);
  dueAt.setDate(now.getDate() + dueInDays);

  const campaign = await prisma.campaign.create({
    data: {
      orgId,
      name,
      status: "active",
      reminderEveryDays,
      dueAt,
      createdBy: user.id,
      recipients: {
        create: ids.map((vendorId) => ({
          vendorId,
          token: newCampaignToken(),
          status: "sent",
        })),
      },
    },
    select: { id: true, name: true },
  });

  await writeAudit(user.id, "campaign.create", orgId);
  return NextResponse.json({
    campaign: { id: campaign.id, name: campaign.name, total: ids.length },
  });
}
