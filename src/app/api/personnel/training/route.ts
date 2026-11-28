import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { syncPersonnelEvidence } from "@/lib/governance/program-evidence";

/**
 * Publish a privacy-training version (Sprint 39). Like the Notice model, each
 * publish bumps the version; coverage is tracked against the latest version.
 */
const schema = z.object({
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(20000),
});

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
  const latest = await prisma.trainingVersion.findFirst({
    where: { orgId: user.orgId },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const version = (latest?.version ?? 0) + 1;
  const tv = await prisma.trainingVersion.create({
    data: {
      orgId: user.orgId,
      title: parsed.data.title,
      body: parsed.data.body,
      version,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "personnel.training.publish",
      target: tv.id,
    },
  });
  await syncPersonnelEvidence(user.orgId);
  return NextResponse.json({ ok: true, id: tv.id, version });
import { hasPlanFeature } from "@/lib/billing";
}
