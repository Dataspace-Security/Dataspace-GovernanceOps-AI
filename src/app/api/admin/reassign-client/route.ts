import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi, isSuper } from "@/lib/admin";
import { writeAudit } from "@/lib/audit";
import { getConsultantCapacity } from "@/lib/consultant";
import { planReassignment } from "@/lib/consultant/capacity";

/**
 * Platform admin: reassign a client org from one consultant to another (S41).
 * Super Admin only. The client org's data is untouched — only the engagement
 * moves and consultant-sourced framework seats migrate (release the losing
 * consultant's, consume the gaining consultant's). Blocks (no orphaning) when
 * the gaining consultant is at their client cap or lacks a free seat.
 */
const schema = z.object({
  clientOrgId: z.string().min(1),
  fromConsultantUserId: z.string().min(1),
  toConsultantUserId: z.string().min(1),
});

export async function POST(req: Request) {
  const auth = await requireAdminApi("ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!isSuper(auth.user.role)) {
    return NextResponse.json(
      { error: "Only a Super Admin can reassign clients" },
      { status: 403 },
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { clientOrgId, fromConsultantUserId, toConsultantUserId } = parsed.data;

  if (fromConsultantUserId === toConsultantUserId) {
    return NextResponse.json(
      { error: "Pick a different consultant to reassign to" },
      { status: 422 },
    );
  }

  const [fromEng, toUser] = await Promise.all([
    prisma.clientEngagement.findUnique({
      where: {
        consultantUserId_clientOrgId: {
          consultantUserId: fromConsultantUserId,
          clientOrgId,
        },
      },
    }),
    prisma.user.findUnique({
      where: { id: toConsultantUserId },
      select: { role: true },
    }),
  ]);
  if (!fromEng || fromEng.status !== "active") {
    return NextResponse.json(
      { error: "Source consultant has no active engagement with that client" },
      { status: 404 },
    );
  }
  if (!toUser || toUser.role !== "CONSULTANT") {
    return NextResponse.json(
      { error: "Target user is not a consultant" },
      { status: 422 },
    );
  }

  // Consultant-sourced frameworks on the client must migrate to the gainer.
  const clientEnts = await prisma.frameworkEntitlement.findMany({
    where: { orgId: clientOrgId, source: "consultant", status: "active" },
    select: { frameworkKey: true },
  });
  const frameworks = clientEnts.map((e) => e.frameworkKey);

  const [toCapacity, toLicenses] = await Promise.all([
    getConsultantCapacity(toConsultantUserId),
    prisma.consultantLicense.findMany({
      where: { consultantUserId: toConsultantUserId },
      select: { frameworkKey: true, seatsTotal: true, seatsUsed: true },
    }),
  ]);

  const plan = planReassignment({
    clientFrameworks: frameworks,
    to: { capacity: toCapacity, licenses: toLicenses },
  });
  if (!plan.ok) {
    return NextResponse.json(
      { error: `Cannot reassign: ${plan.blockers.join(" ")}` },
      { status: 409 },
    );
  }

  // Migrate seats + move the engagement atomically. Entitlement rows stay on
  // the client org (source "consultant"); only seat accounting changes hands.
  await prisma.$transaction([
    // Release the losing consultant's seats.
    ...frameworks.map((fk) =>
      prisma.consultantLicense.updateMany({
        where: {
          consultantUserId: fromConsultantUserId,
          frameworkKey: fk,
          seatsUsed: { gt: 0 },
        },
        data: { seatsUsed: { decrement: 1 } },
      }),
    ),
    // Consume the gaining consultant's seats.
    ...frameworks.map((fk) =>
      prisma.consultantLicense.updateMany({
        where: { consultantUserId: toConsultantUserId, frameworkKey: fk },
        data: { seatsUsed: { increment: 1 } },
      }),
    ),
    // Losing consultant loses access immediately (engagement removed).
    prisma.clientEngagement.delete({ where: { id: fromEng.id } }),
    // Gaining consultant gains an active engagement (idempotent on the pair).
    prisma.clientEngagement.upsert({
      where: {
        consultantUserId_clientOrgId: {
          consultantUserId: toConsultantUserId,
          clientOrgId,
        },
      },
      update: { status: "active" },
      create: {
        consultantUserId: toConsultantUserId,
        clientOrgId,
        status: "active",
      },
    }),
  ]);

  await writeAudit(auth.user.id, "consultant.reassign", clientOrgId, {
    fromConsultantUserId,
    toConsultantUserId,
    frameworks,
  });

  return NextResponse.json({ ok: true, migratedFrameworks: frameworks });
}
