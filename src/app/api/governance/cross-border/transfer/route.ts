import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Cross-border transfer register (§16; XBT). Records transfers with their
 * destination, categories and legal basis. Admin + org, audited, IDOR-safe.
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

// NOTE: dataCategories/status are `.optional()`, NOT `.default()`. patchSchema
// derives from this via `.partial()`, and Zod's `.partial()` does NOT strip a
// `.default()` — so a defaulted field would parse to its default (e.g. [] /
// "active") on a PATCH that omits it, silently wiping dataCategories and
// reactivating ceased transfers. Keeping them optional means an omitted field
// is `undefined`, so the PATCH handler correctly preserves the existing value.
// POST applies the defaults explicitly.
const createSchema = z.object({
  destination: z.string().min(1).max(120),
  recipient: z.string().max(200).optional().nullable(),
  purpose: z.string().max(300).optional().nullable(),
  dataCategories: z.array(z.string().max(80)).max(50).optional(),
  basis: z.string().max(120).optional().nullable(),
  safeguards: z.string().max(2000).optional().nullable(),
  status: z.enum(["active", "ceased"]).optional(),
  notes: z.string().max(2000).optional().nullable(),
  // S47-3: transfer-impact assessment captured up front.
  riskAssessment: z.string().max(4000).optional().nullable(),
});

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;
  const created = await prisma.crossBorderTransfer.create({
    data: {
      orgId: user.orgId!,
      destination: d.destination.trim(),
      recipient: d.recipient?.trim() || null,
      purpose: d.purpose?.trim() || null,
      dataCategories: (d.dataCategories ?? [])
        .map((c) => c.trim())
        .filter(Boolean),
      basis: d.basis?.trim() || null,
      safeguards: d.safeguards?.trim() || null,
      status: d.status ?? "active",
      notes: d.notes?.trim() || null,
      riskAssessment: d.riskAssessment?.trim() || null,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "cross-border.create",
      target: created.id,
    },
  });
  return NextResponse.json({ ok: true, id: created.id });
}

// S47-3: the approval gate transitions (submit / decide) ride on PATCH.
const patchSchema = createSchema.partial().extend({
  approval: z.enum(["draft", "pending", "approved", "rejected"]).optional(),
  decisionNote: z.string().max(2000).optional().nullable(),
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
  const existing = await prisma.crossBorderTransfer.findFirst({
    where: { id, orgId: user.orgId! },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const d = parsed.data;
  // A concluded decision (approved/rejected) stamps the decider + timestamp;
  // reverting to draft/pending clears them.
  const decided = d.approval === "approved" || d.approval === "rejected";
  await prisma.crossBorderTransfer.update({
    where: { id },
    data: {
      destination: d.destination?.trim() || existing.destination,
      recipient:
        d.recipient === undefined
          ? existing.recipient
          : d.recipient?.trim() || null,
      purpose:
        d.purpose === undefined ? existing.purpose : d.purpose?.trim() || null,
      dataCategories: d.dataCategories
        ? d.dataCategories.map((c) => c.trim()).filter(Boolean)
        : existing.dataCategories,
      basis: d.basis === undefined ? existing.basis : d.basis?.trim() || null,
      safeguards:
        d.safeguards === undefined
          ? existing.safeguards
          : d.safeguards?.trim() || null,
      status: d.status ?? existing.status,
      notes: d.notes === undefined ? existing.notes : d.notes?.trim() || null,
      riskAssessment:
        d.riskAssessment === undefined
          ? existing.riskAssessment
          : d.riskAssessment?.trim() || null,
      approval: d.approval ?? existing.approval,
      ...(d.approval !== undefined
        ? {
            decidedBy: decided ? user.id : null,
            decidedAt: decided ? new Date() : null,
            decisionNote: decided ? d.decisionNote?.trim() || null : null,
          }
        : {}),
    },
  });
  const action =
    d.approval === "approved"
      ? "cross-border.approve"
      : d.approval === "rejected"
        ? "cross-border.reject"
        : d.approval === "pending"
          ? "cross-border.submit"
          : "cross-border.update";
  await prisma.auditLog.create({
    data: { actorId: user.id, action, target: id },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const existing = await prisma.crossBorderTransfer.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.crossBorderTransfer.delete({ where: { id } });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "cross-border.delete", target: id },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
