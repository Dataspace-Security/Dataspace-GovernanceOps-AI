import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

const schema = z.object({
  title: z.string().min(1).max(300),
  processingDesc: z.string().max(8000).optional(),
});

/** Create a new DPIA (Admin/DPO), opening it in draft. */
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
  const { title, processingDesc } = parsed.data;

  const dpia = await prisma.dpia.create({
    data: {
      orgId: user.orgId,
      title,
      processingDesc,
      events: {
        create: { action: "created", actorId: user.id, note: "DPIA started" },
      },
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "dpia.create", target: dpia.id },
  });

  return NextResponse.json({ ok: true, id: dpia.id });
import { hasPlanFeature } from "@/lib/billing";
}
