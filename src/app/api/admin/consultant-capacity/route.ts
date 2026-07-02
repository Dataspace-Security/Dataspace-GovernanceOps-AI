import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi, isSuper } from "@/lib/admin";
import { writeAudit } from "@/lib/audit";

/**
 * Platform admin: set a consultant's client capacity (S41). null/empty = uncapped.
 * Super Admin only. Allowed to set below the current active count — existing
 * clients keep working, only new onboarding is blocked until they free a slot.
 */
const schema = z.object({
  consultantUserId: z.string().min(1),
  maxClients: z.number().int().min(0).nullable(),
});

export async function PATCH(req: Request) {
  const auth = await requireAdminApi("ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!isSuper(auth.user.role)) {
    return NextResponse.json(
      { error: "Only a Super Admin can set consultant capacity" },
      { status: 403 },
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { consultantUserId, maxClients } = parsed.data;

  const consultant = await prisma.user.findUnique({
    where: { id: consultantUserId },
    select: { role: true },
  });
  if (!consultant || consultant.role !== "CONSULTANT") {
    return NextResponse.json(
      { error: "Target user is not a consultant" },
      { status: 422 },
    );
  }

  await prisma.user.update({
    where: { id: consultantUserId },
    data: { consultantMaxClients: maxClients },
  });
  await writeAudit(auth.user.id, "consultant.capacity.set", consultantUserId, {
    maxClients,
  });
  return NextResponse.json({ ok: true });
}
