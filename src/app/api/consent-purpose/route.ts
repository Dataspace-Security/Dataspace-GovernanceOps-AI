import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

const createSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  required: z.boolean().optional(),
});
const patchSchema = z.object({
  id: z.string().min(1),
  active: z.boolean().optional(),
  noticeBody: z.string().max(8000).nullable().optional(),
  // Publish a new notice version — invalidates prior grants (re-consent due).
  publish: z.boolean().optional(),
});

/** Create a consent purpose (Admin). */
export async function POST(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const p = await prisma.consentPurposeDef.create({
    data: {
      orgId: user.orgId,
      name: parsed.data.name,
      description: parsed.data.description,
      required: parsed.data.required ?? false,
    },
  });
  return NextResponse.json({ ok: true, id: p.id });
}

/** Activate / deactivate a consent purpose (Admin). */
export async function PATCH(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const { id, active, noticeBody, publish } = parsed.data;
  const existing = await prisma.consentPurposeDef.findUnique({ where: { id } });
  if (!existing || existing.orgId !== user.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.consentPurposeDef.update({
    where: { id },
    data: {
      ...(active !== undefined ? { active } : {}),
      ...(noticeBody !== undefined ? { noticeBody } : {}),
      // Publishing bumps the version, making prior grants re-consent-due.
      ...(publish ? { noticeVersion: { increment: 1 } } : {}),
    },
  });
  if (publish) {
    await prisma.auditLog.create({
      data: { actorId: user.id, action: "consent.notice.publish", target: id },
    });
  }
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
