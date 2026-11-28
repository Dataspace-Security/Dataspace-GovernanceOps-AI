import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Designate the org's governance contacts (DPDP §8 published DPO/contact, §13
 * grievance officer). One row per role — upsert. Admin + org, audited.
 */
const schema = z.object({
  role: z.enum(["dpo", "grievance"]),
  name: z.string().min(1).max(160),
  designation: z.string().max(160).optional().nullable(),
  email: z.string().email().max(200),
  phone: z.string().max(60).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  escalationEmail: z.string().max(200).optional().nullable(),
  slaDays: z.number().int().min(0).max(365).optional().nullable(),
  published: z.boolean().default(false),
});

async function requireAdminOrg() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user;
}

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;
  const data = {
    name: d.name.trim(),
    designation: d.designation?.trim() || null,
    email: d.email.trim(),
    phone: d.phone?.trim() || null,
    address: d.address?.trim() || null,
    escalationEmail: d.escalationEmail?.trim() || null,
    slaDays: d.slaDays ?? null,
    published: d.published,
  };
  await prisma.governanceContact.upsert({
    where: { orgId_role: { orgId: user.orgId!, role: d.role } },
    create: { orgId: user.orgId!, role: d.role, ...data },
    update: data,
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: `governance-contact.${d.role}`,
      target: user.orgId!,
    },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
