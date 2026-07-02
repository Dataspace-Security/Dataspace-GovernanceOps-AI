import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi, isSuper } from "@/lib/admin";
import { writeAudit } from "@/lib/audit";

/**
 * Platform admin: link a CONSULTANT to an existing client Organization by
 * creating a ClientEngagement. Super Admin only — engagements are cross-tenant.
 */
const schema = z.object({
  consultantUserId: z.string().min(1),
  clientOrgId: z.string().min(1),
});

export async function POST(req: Request) {
  const auth = await requireAdminApi("ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!isSuper(auth.user.role)) {
    return NextResponse.json(
      { error: "Only a Super Admin can manage engagements" },
      { status: 403 },
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { consultantUserId, clientOrgId } = parsed.data;

  const consultant = await prisma.user.findUnique({
    where: { id: consultantUserId },
    select: { role: true },
  });
  if (!consultant || consultant.role !== "CONSULTANT") {
    return NextResponse.json(
      { error: "Target user is not a consultant" },
      { status: 422 },
    );
  }
  const org = await prisma.organization.findUnique({
    where: { id: clientOrgId },
    select: { id: true },
  });
  if (!org) {
    return NextResponse.json({ error: "Org not found" }, { status: 404 });
  }

  // Idempotent on the unique (consultant, client) pair.
  const engagement = await prisma.clientEngagement.upsert({
    where: { consultantUserId_clientOrgId: { consultantUserId, clientOrgId } },
    update: { status: "active" },
    create: { consultantUserId, clientOrgId, status: "active" },
  });
  await writeAudit(auth.user.id, "engagement.create", engagement.id, {
    consultantUserId,
    clientOrgId,
  });

  return NextResponse.json({ ok: true, id: engagement.id });
}

export async function DELETE(req: Request) {
  const auth = await requireAdminApi("ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!isSuper(auth.user.role)) {
    return NextResponse.json(
      { error: "Only a Super Admin can manage engagements" },
      { status: 403 },
    );
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const existing = await prisma.clientEngagement.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.clientEngagement.delete({ where: { id } });
  await writeAudit(auth.user.id, "engagement.revoke", id);
  return NextResponse.json({ ok: true });
}
