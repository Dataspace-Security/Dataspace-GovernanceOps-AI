import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

const schema = z.object({ enabled: z.boolean() });

/** Enable/disable the org's public DPR intake link. */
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

  const existing = await prisma.dsrShare.findUnique({
    where: { orgId: user.orgId },
  });
  const token = existing?.token ?? randomUUID().replace(/-/g, "");

  const share = await prisma.dsrShare.upsert({
    where: { orgId: user.orgId },
    update: { enabled: parsed.data.enabled },
    create: { orgId: user.orgId, token, enabled: parsed.data.enabled },
  });

  return NextResponse.json({
    ok: true,
    token: share.token,
    enabled: share.enabled,
  });
import { hasPlanFeature } from "@/lib/billing";
}
