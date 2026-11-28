import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { isSuper } from "@/lib/admin";
import { writeAudit } from "@/lib/audit";
import { canAssign } from "@/lib/consultant-license";
import { isEntitlementActive } from "@/lib/entitlements";

/**
 * Assign / revoke a framework to a client org from a consultant's license
 * (Sprint 40, S40-4). Caller must be the consultant themselves (with an active
 * engagement to the client) or a Super Admin. Assigning consumes a seat and
 * grants the client a FrameworkEntitlement(source:"consultant"); revoking
 * returns the seat. Seat math is guarded so a re-assign never double-consumes.
 */
const schema = z.object({
  consultantUserId: z.string().min(1),
  clientOrgId: z.string().min(1),
  frameworkKey: z.string().min(1),
});

async function authorize(req: Request) {
  const user = await requireUser();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return { error: "Invalid request", status: 422 } as const;
  const { consultantUserId } = parsed.data;
  // Self (consultant acting on their own license) or a Super Admin.
  if (user.id !== consultantUserId && !isSuper(user.role)) {
    return { error: "Forbidden", status: 403 } as const;
  }
  // The consultant must hold an active engagement with the client org.
  const eng = await prisma.clientEngagement.findUnique({
    where: {
      consultantUserId_clientOrgId: {
        consultantUserId,
        clientOrgId: parsed.data.clientOrgId,
      },
    },
    select: { status: true },
  });
  if (!eng || eng.status !== "active") {
    return {
      error: "No active engagement with that client",
      status: 403,
    } as const;
  }
  return { user, ...parsed.data } as const;
}

export async function POST(req: Request) {
  const a = await authorize(req);
  if ("error" in a)
    return NextResponse.json({ error: a.error }, { status: a.status });
  const { user, consultantUserId, clientOrgId, frameworkKey } = a;

  const license = await prisma.consultantLicense.findUnique({
    where: {
      consultantUserId_frameworkKey: { consultantUserId, frameworkKey },
    },
  });
  if (!license) {
    return NextResponse.json(
      { error: "No license for this framework" },
      { status: 404 },
    );
  }

  // API-20(a,b): refuse to overwrite an existing non-consultant entitlement —
  // the client's purchased or trial access must never be replaced by a consultant
  // grant. Also check idempotent re-assignment of an existing consultant grant.
  const existing = await prisma.frameworkEntitlement.findUnique({
    where: { orgId_frameworkKey: { orgId: clientOrgId, frameworkKey } },
    select: { source: true, status: true },
  });
  if (existing) {
    if (existing.source !== "consultant") {
      return NextResponse.json(
        { error: "Client already has a direct entitlement for this framework" },
        { status: 409 },
      );
    }
    if (isEntitlementActive(existing)) {
      return NextResponse.json({ ok: true, alreadyAssigned: true });
    }
  }

  // API-20(a): atomic seat allocation — increment only when a seat is available.
  // This is a single SQL statement: no race between check and consume.
  const consumed = await prisma.consultantLicense.updateMany({
    where: {
      id: license.id,
      seatsUsed: { lt: license.seatsTotal },
    },
    data: { seatsUsed: { increment: 1 } },
  });
  if (consumed.count === 0) {
    return NextResponse.json({ error: "No seats available" }, { status: 409 });
  }

  await prisma.frameworkEntitlement.upsert({
    where: { orgId_frameworkKey: { orgId: clientOrgId, frameworkKey } },
    update: { source: "consultant", status: "active" },
    create: {
      orgId: clientOrgId,
      frameworkKey,
      source: "consultant",
      status: "active",
    },
  });

  await writeAudit(
    user.id,
    "consultant.assign",
    `${clientOrgId}:${frameworkKey}`,
    {
      consultantUserId,
    },
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const a = await authorize(req);
  if ("error" in a)
    return NextResponse.json({ error: a.error }, { status: a.status });
  const { user, consultantUserId, clientOrgId, frameworkKey } = a;

  const existing = await prisma.frameworkEntitlement.findUnique({
    where: { orgId_frameworkKey: { orgId: clientOrgId, frameworkKey } },
    select: { id: true, source: true },
  });
  if (existing && existing.source === "consultant") {
    await prisma.$transaction([
      prisma.frameworkEntitlement.delete({ where: { id: existing.id } }),
      prisma.consultantLicense.updateMany({
        where: {
          consultantUserId,
          frameworkKey,
          seatsUsed: { gt: 0 },
        },
        data: { seatsUsed: { decrement: 1 } },
      }),
    ]);
    await writeAudit(
      user.id,
      "consultant.revoke",
      `${clientOrgId}:${frameworkKey}`,
      {
        consultantUserId,
      },
    );
  }
  return NextResponse.json({ ok: true });
}
