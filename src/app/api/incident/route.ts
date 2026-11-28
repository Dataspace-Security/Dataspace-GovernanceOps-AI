import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasPlanFeature } from "@/lib/billing";
import { hasRole } from "@/lib/utils";

const schema = z.object({
  title: z.string().min(1).max(300),
  type: z.enum([
    "personal_data_breach",
    "security_incident",
    "availability",
    "other",
  ]),
  severity: z.enum(["low", "medium", "high", "critical"]),
  discoveredAt: z.string().datetime().optional(),
  dataCategories: z.array(z.string().max(100)).max(30).optional(),
  affectedCount: z.number().int().nonnegative().optional(),
  description: z.string().max(8000).optional(),
});

/** Report a new incident (Admin/DPO), opening the 72-hour clock. */
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user.orgId) {
      return NextResponse.json({ error: "No organisation" }, { status: 400 });
    }
    if (!(await hasPlanFeature(user.orgId, "governance"))) {
      return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
    }
    if (!hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;

  const incident = await prisma.incident.create({
    data: {
      orgId: user.orgId,
      title: d.title,
      type: d.type,
      severity: d.severity,
      discoveredAt: d.discoveredAt ? new Date(d.discoveredAt) : new Date(),
      dataCategories: d.dataCategories ?? [],
      affectedCount: d.affectedCount,
      description: d.description,
      events: {
        create: {
          action: "reported",
          actorId: user.id,
          note: "Incident logged",
        },
      },
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "incident.report", target: incident.id },
  });

  return NextResponse.json({ ok: true, id: incident.id });
}
