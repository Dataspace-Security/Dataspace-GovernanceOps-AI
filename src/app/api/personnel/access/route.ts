import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Grant / revoke a person's access to a data store (Sprint 39). Used to build
 * the access map; offboarding revokes all access at once (see personnel route).
 */
const grantSchema = z.object({
  personnelId: z.string().min(1),
  dataStoreId: z.string().min(1),
});

async function guard(orgId: string, personnelId: string, dataStoreId?: string) {
  const person = await prisma.personnel.findFirst({
    where: { id: personnelId, orgId },
    select: { id: true },
  });
  if (!person) return false;
  if (dataStoreId) {
    const store = await prisma.dataStore.findFirst({
      where: { id: dataStoreId, orgId },
      select: { id: true },
    });
    if (!store) return false;
  }
  return true;
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = grantSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const { personnelId, dataStoreId } = parsed.data;
  if (!(await guard(user.orgId, personnelId, dataStoreId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.personnelAccess.create({ data: { personnelId, dataStoreId } });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "personnel.access.grant",
      target: personnelId,
    },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const url = new URL(req.url);
  const accessId = url.searchParams.get("accessId");

  // Precise revoke of a single access link (tenant-guarded via the person).
  if (accessId) {
    const access = await prisma.personnelAccess.findFirst({
      where: { id: accessId, personnel: { orgId: user.orgId } },
      select: { id: true, personnelId: true },
    });
    if (!access) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await prisma.personnelAccess.delete({ where: { id: access.id } });
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "personnel.access.revoke",
        target: access.personnelId,
      },
    });
    return NextResponse.json({ ok: true });
  }

  // Bulk revoke of all of a person's access (used on offboarding).
  const personnelId = url.searchParams.get("personnelId");
  if (!personnelId) {
    return NextResponse.json({ error: "Missing params" }, { status: 400 });
  }
  if (!(await guard(user.orgId, personnelId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.personnelAccess.deleteMany({ where: { personnelId } });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "personnel.access.revoke",
      target: personnelId,
    },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
