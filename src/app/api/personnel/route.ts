import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { syncPersonnelEvidence } from "@/lib/governance/program-evidence";

/**
 * Personnel register CRUD (Sprint 39). Admin + governance org. Offboarding
 * sets status + revokes all access in one step (the compliant default) and is
 * audited, producing the access-revocation evidence DPDP §8(5) expects.
 */
async function requireAdminOrg() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user;
}

const createSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email().max(200),
  role: z.string().max(120).optional(),
  department: z.string().max(120).optional(),
});

const patchSchema = z.object({
  action: z.enum(["offboard", "reactivate"]),
});

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;
  const person = await prisma.personnel.create({
    data: {
      orgId: user.orgId!,
      name: d.name,
      email: d.email,
      role: d.role || null,
      department: d.department || null,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "personnel.create", target: person.id },
  });
  await syncPersonnelEvidence(user.orgId!);
  return NextResponse.json({ ok: true, id: person.id });
}

export async function PATCH(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const existing = await prisma.personnel.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (parsed.data.action === "offboard") {
    // Offboard + revoke all access in one step — the compliant default.
    await prisma.$transaction([
      prisma.personnelAccess.deleteMany({ where: { personnelId: id } }),
      prisma.personnel.update({
        where: { id },
        data: { status: "offboarded", offboardedAt: new Date() },
      }),
    ]);
    await prisma.auditLog.create({
      data: { actorId: user.id, action: "personnel.offboard", target: id },
    });
  } else {
    await prisma.personnel.update({
      where: { id },
      data: { status: "active", offboardedAt: null },
    });
    await prisma.auditLog.create({
      data: { actorId: user.id, action: "personnel.reactivate", target: id },
    });
  }
  await syncPersonnelEvidence(user.orgId!);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const existing = await prisma.personnel.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.personnel.delete({ where: { id } });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "personnel.delete", target: id },
  });
  await syncPersonnelEvidence(user.orgId!);
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
