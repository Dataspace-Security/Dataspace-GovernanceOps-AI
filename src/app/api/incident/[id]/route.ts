import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import type { Prisma } from "@prisma/client";

const schema = z.object({
  action: z.enum([
    "confirm",
    "contain",
    "notify_board",
    "notify_principals",
    "review",
    "resolve",
    "close",
    "note",
  ]),
  note: z.string().max(8000).optional(),
});

/** Advance an incident through its workflow (Admin/DPO), writing an audit event. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { action, note } = parsed.data;

  const existing = await prisma.incident.findUnique({ where: { id } });
  if (!existing || existing.orgId !== user.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const now = new Date();
  const data: Prisma.IncidentUpdateInput = {};
  switch (action) {
    case "confirm":
      data.confirmedAt = now;
      break;
    case "contain":
      data.status = "contained";
      break;
    case "notify_board":
      data.boardNotifiedAt = now;
      data.status = "notified";
      break;
    case "notify_principals":
      data.principalsNotifiedAt = now;
      break;
    case "review":
      data.rootCause = note ?? existing.rootCause;
      data.status = "resolved";
      break;
    case "resolve":
      data.status = "resolved";
      break;
    case "close":
      data.status = "closed";
      data.closedAt = now;
      break;
    case "note":
      break;
  }

  if (action !== "note") {
    await prisma.incident.update({ where: { id }, data });
  }
  await prisma.incidentEvent.create({
    data: { incidentId: id, action, note, actorId: user.id },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: `incident.${action}`, target: id },
  });

  return NextResponse.json({ ok: true });
}
