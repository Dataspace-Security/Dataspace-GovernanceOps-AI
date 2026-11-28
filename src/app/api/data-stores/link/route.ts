import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Link / unlink a Data Store to a RoPA record (Sprint 39, S39-3). Both sides
 * are tenant-guarded against the admin's org.
 */
const schema = z.object({
  dataStoreId: z.string().min(1),
  ropaId: z.string().min(1),
});

async function guard(orgId: string, dataStoreId: string, ropaId: string) {
  const store = await prisma.dataStore.findFirst({
    where: { id: dataStoreId, orgId },
    select: { id: true },
  });
  if (!store) return false;
  const ropa = await prisma.ropaEntry.findFirst({
    where: { id: ropaId, assessment: { orgId } },
    select: { id: true },
  });
  return Boolean(ropa);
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
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const { dataStoreId, ropaId } = parsed.data;
  if (!(await guard(user.orgId, dataStoreId, ropaId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.dataStoreLink.upsert({
    where: { dataStoreId_ropaId: { dataStoreId, ropaId } },
    update: {},
    create: { dataStoreId, ropaId },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "data-store.ropa.link",
      target: dataStoreId,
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
  const dataStoreId = url.searchParams.get("dataStoreId");
  const ropaId = url.searchParams.get("ropaId");
  if (!dataStoreId || !ropaId) {
    return NextResponse.json({ error: "Missing params" }, { status: 400 });
  }
  if (!(await guard(user.orgId, dataStoreId, ropaId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.dataStoreLink
    .delete({ where: { dataStoreId_ropaId: { dataStoreId, ropaId } } })
    .catch(() => null);
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "data-store.ropa.unlink",
      target: dataStoreId,
    },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
