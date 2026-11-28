import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Guardian-consent register (§9(1); CHL). Admins add records manually and move
 * them pending → verified → withdrawn. Admin + org, audited, IDOR-safe.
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

const METHODS = [
  "self_declared",
  "id_document",
  "digital_locker",
  "payment_card",
  "other",
] as const;

const createSchema = z.object({
  childRef: z.string().min(1).max(200),
  childName: z.string().max(160).optional().nullable(),
  guardianName: z.string().max(160).optional().nullable(),
  guardianEmail: z.string().max(200).optional().nullable(),
  relationship: z.string().max(80).optional().nullable(),
  purpose: z.string().max(300).optional().nullable(),
  method: z.enum(METHODS).default("self_declared"),
});

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;
  const created = await prisma.guardianConsent.create({
    data: {
      orgId: user.orgId!,
      childRef: d.childRef.trim(),
      childName: d.childName?.trim() || null,
      guardianName: d.guardianName?.trim() || null,
      guardianEmail: d.guardianEmail?.trim() || null,
      relationship: d.relationship?.trim() || null,
      purpose: d.purpose?.trim() || null,
      method: d.method,
      source: "portal",
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "guardian-consent.create",
      target: created.id,
    },
  });
  return NextResponse.json({ ok: true, id: created.id });
}

const patchSchema = z.object({
  status: z.enum(["pending", "verified", "withdrawn"]),
});

export async function PATCH(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const existing = await prisma.guardianConsent.findFirst({
    where: { id, orgId: user.orgId! },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const { status } = parsed.data;
  await prisma.guardianConsent.update({
    where: { id },
    data: {
      status,
      // Preserve the original verification timestamp on withdrawal (it is audit
      // evidence that consent *was* obtained); only clear it on revert to pending.
      verifiedAt:
        status === "verified"
          ? (existing.verifiedAt ?? new Date())
          : status === "withdrawn"
            ? existing.verifiedAt
            : null,
      // Idempotent: keep the first withdrawal time; cleared when un-withdrawn.
      withdrawnAt:
        status === "withdrawn" ? (existing.withdrawnAt ?? new Date()) : null,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: `guardian-consent.${status}`,
      target: id,
    },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const existing = await prisma.guardianConsent.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.guardianConsent.delete({ where: { id } });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "guardian-consent.delete", target: id },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
