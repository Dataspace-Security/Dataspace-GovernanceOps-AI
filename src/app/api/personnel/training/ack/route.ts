import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { syncPersonnelEvidence } from "@/lib/governance/program-evidence";

/**
 * Record a privacy-training acknowledgement for a person against the current
 * training version (Sprint 39). Idempotent (unique personnel+version).
 */
const schema = z.object({ personnelId: z.string().min(1) });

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

  const current = await prisma.trainingVersion.findFirst({
    where: { orgId: user.orgId },
    orderBy: { version: "desc" },
    select: { id: true },
  });
  if (!current) {
    return NextResponse.json(
      { error: "No published training" },
      { status: 409 },
    );
  }
  // Tenant guard the person.
  const person = await prisma.personnel.findFirst({
    where: { id: parsed.data.personnelId, orgId: user.orgId },
    select: { id: true },
  });
  if (!person) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.trainingAck.upsert({
    where: {
      personnelId_trainingVersionId: {
        personnelId: person.id,
        trainingVersionId: current.id,
      },
    },
    update: {},
    create: { personnelId: person.id, trainingVersionId: current.id },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "personnel.training.ack",
      target: person.id,
    },
  });
  await syncPersonnelEvidence(user.orgId);
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
