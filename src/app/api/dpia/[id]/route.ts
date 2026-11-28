import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("edit"),
    title: z.string().min(1).max(300).optional(),
    processingDesc: z.string().max(8000).optional(),
    necessity: z.string().max(8000).optional(),
    proportionality: z.string().max(8000).optional(),
    owner: z.string().max(200).optional(),
    inherentLikelihood: z.number().int().min(1).max(5).optional(),
    inherentSeverity: z.number().int().min(1).max(5).optional(),
  }),
  z.object({
    action: z.literal("add_risk"),
    description: z.string().min(1).max(2000),
    likelihood: z.number().int().min(1).max(5).default(3),
    severity: z.number().int().min(1).max(5).default(3),
    mitigation: z.string().max(2000).optional(),
  }),
  z.object({
    action: z.literal("update_risk"),
    riskId: z.string().min(1),
    likelihood: z.number().int().min(1).max(5).optional(),
    severity: z.number().int().min(1).max(5).optional(),
    mitigation: z.string().max(2000).optional(),
    mitigationOwner: z.string().max(200).optional(),
    mitigated: z.boolean().optional(),
  }),
  z.object({ action: z.literal("remove_risk"), riskId: z.string().min(1) }),
  z.object({
    action: z.literal("add_link"),
    kind: z.enum(["system", "ropa"]),
    refId: z.string().min(1),
    label: z.string().min(1).max(300),
  }),
  z.object({ action: z.literal("remove_link"), linkId: z.string().min(1) }),
  z.object({
    action: z.enum(["submit", "approve", "reject", "note"]),
    note: z.string().max(8000).optional(),
  }),
]);

/** Mutate a DPIA: questionnaire, risks, links, and sign-off transitions. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const body = parsed.data;

  const dpia = await prisma.dpia.findUnique({ where: { id } });
  if (!dpia || dpia.orgId !== user.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  switch (body.action) {
    case "edit": {
      const { action: _a, ...fields } = body;
      void _a;
      await prisma.dpia.update({ where: { id }, data: fields });
      break;
    }
    case "add_risk":
      await prisma.dpiaRisk.create({
        data: {
          dpiaId: id,
          description: body.description,
          likelihood: body.likelihood,
          severity: body.severity,
          mitigation: body.mitigation,
        },
      });
      break;
    case "update_risk": {
      const { riskId, action: _a, ...fields } = body;
      void _a;
      const risk = await prisma.dpiaRisk.findFirst({
        where: { id: riskId, dpiaId: id },
      });
      if (!risk)
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      await prisma.dpiaRisk.update({ where: { id: riskId }, data: fields });
      break;
    }
    case "remove_risk": {
      const risk = await prisma.dpiaRisk.findFirst({
        where: { id: body.riskId, dpiaId: id },
      });
      if (!risk)
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      await prisma.dpiaRisk.delete({ where: { id: body.riskId } });
      break;
    }
    case "add_link": {
      // Verify the referenced record belongs to the caller's org before linking
      // (mirrors data-stores/link) — never persist a cross-tenant refId.
      const refOwned =
        body.kind === "system"
          ? await prisma.systemAsset.findFirst({
              where: { id: body.refId, orgId: user.orgId },
              select: { id: true },
            })
          : await prisma.ropaEntry.findFirst({
              where: { id: body.refId, assessment: { orgId: user.orgId } },
              select: { id: true },
            });
      if (!refOwned)
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      await prisma.dpiaLink.create({
        data: {
          dpiaId: id,
          kind: body.kind,
          refId: body.refId,
          label: body.label,
        },
      });
      break;
    }
    case "remove_link": {
      const link = await prisma.dpiaLink.findFirst({
        where: { id: body.linkId, dpiaId: id },
      });
      if (!link)
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      await prisma.dpiaLink.delete({ where: { id: body.linkId } });
      break;
    }
    case "submit":
      await prisma.dpia.update({
        where: { id },
        data: { status: "in_review" },
      });
      break;
    case "approve":
      await prisma.dpia.update({
        where: { id },
        data: {
          status: "approved",
          decision: body.note,
          decidedAt: new Date(),
        },
      });
      break;
    case "reject":
      await prisma.dpia.update({
        where: { id },
        data: {
          status: "rejected",
          decision: body.note,
          decidedAt: new Date(),
        },
      });
      break;
    case "note":
      break;
  }

  // Record an event for state-changing/notable actions.
  await prisma.dpiaEvent.create({
    data: {
      dpiaId: id,
      action: body.action,
      note: "note" in body ? body.note : undefined,
      actorId: user.id,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: `dpia.${body.action}`, target: id },
  });

  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
