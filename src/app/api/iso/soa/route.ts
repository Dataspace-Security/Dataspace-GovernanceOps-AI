import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { SOA_STATUSES } from "@/lib/iso/soa";
import { ISO_27001_ANNEX_A } from "@/lib/iso/catalog";
import { writeAudit } from "@/lib/audit";

const VALID_CODES = new Set(ISO_27001_ANNEX_A.map((c) => c.code));

const schema = z.object({
  controlCode: z.string().refine((c) => VALID_CODES.has(c), "Unknown control"),
  applicable: z.boolean(),
  justification: z.string().trim().max(4000).default(""),
  status: z.enum(SOA_STATUSES),
  owner: z.string().trim().max(120).optional().nullable(),
});

/** Upsert one Statement-of-Applicability row. Entitlement-gated. */
export async function PATCH(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const { controlCode, applicable, justification, status, owner } = parsed.data;
  const ownerVal = owner === undefined ? undefined : owner || null;

  await prisma.isoSoaEntry.upsert({
    where: { orgId_controlCode: { orgId, controlCode } },
    update: {
      applicable,
      justification,
      status,
      ...(ownerVal !== undefined ? { owner: ownerVal } : {}),
    },
    create: {
      orgId,
      controlCode,
      applicable,
      justification,
      status,
      owner: ownerVal ?? null,
    },
  });
  await writeAudit(user.id, "iso.soa.update", controlCode, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
