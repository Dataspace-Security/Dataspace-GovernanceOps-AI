import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

const SECTIONS = ["status", "certifications", "policies", "board"] as const;

const schema = z.object({
  enabled: z.boolean(),
  sections: z.array(z.enum(SECTIONS)).default([]),
});

/** Enable/disable the org's public Trust Center share and pick its sections. */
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
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { enabled, sections } = parsed.data;

  const existing = await prisma.trustShare.findUnique({
    where: { orgId: user.orgId },
  });
  const token = existing?.token ?? randomUUID().replace(/-/g, "");

  const share = await prisma.trustShare.upsert({
    where: { orgId: user.orgId },
    update: { enabled, sections },
    create: { orgId: user.orgId, token, enabled, sections },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "trustshare.update",
      target: enabled ? "enabled" : "disabled",
    },
  });

  return NextResponse.json({
    ok: true,
    token: share.token,
    enabled: share.enabled,
    sections: share.sections,
  });
import { hasPlanFeature } from "@/lib/billing";
}
