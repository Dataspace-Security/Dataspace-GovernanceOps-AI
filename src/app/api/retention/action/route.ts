import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Records an erasure-lifecycle decision (RET-3, DPDP §8(7)). The worklist surfaces
 * data stores that are due for erasure; an admin acts on a row here. This NEVER
 * deletes personal data — it logs the decision (erase / extend / hold / release)
 * and the worklist derives the subject's live state from this append-only log.
 */
const schema = z.object({
  subjectRef: z.string().min(1).max(200),
  subjectLabel: z.string().max(200).optional().nullable(),
  action: z.enum(["erase", "extend", "hold", "release"]),
  policyId: z.string().max(60).optional().nullable(),
  reason: z.string().max(2000).optional().nullable(),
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

  // If a policy is named, it must belong to this org (IDOR-safe link).
  let policyId: string | null = null;
  if (d.policyId) {
    const policy = await prisma.retentionPolicy.findFirst({
      where: { id: d.policyId, orgId: user.orgId! },
      select: { id: true },
    });
    if (!policy) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    policyId = policy.id;
  }

  const created = await prisma.retentionAction.create({
    data: {
      orgId: user.orgId!,
      policyId,
      subjectRef: d.subjectRef.trim(),
      subjectLabel: d.subjectLabel?.trim() || null,
      action: d.action,
      reason: d.reason?.trim() || null,
      actorId: user.id,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: `retention-action.${d.action}`,
      target: created.id,
    },
  });
  return NextResponse.json({ ok: true, id: created.id });
import { hasPlanFeature } from "@/lib/billing";
}
