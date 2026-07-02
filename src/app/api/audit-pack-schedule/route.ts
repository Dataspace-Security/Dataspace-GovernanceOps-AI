import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { hasPlanFeature } from "@/lib/billing";

const FRAMEWORKS = ["dpdp", "sebi_cscrf"] as const;

const schema = z.object({
  enabled: z.boolean(),
  cadence: z.enum(["weekly", "monthly"]).default("monthly"),
  framework: z.enum(FRAMEWORKS).nullable().default(null),
  recipients: z.array(z.string().email().max(200)).max(20).default([]),
});

async function requireAdmin() {
  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user as typeof user & { orgId: string };
}

/** Read the org's audit-pack email schedule (Admin). */
export async function GET() {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const schedule = await prisma.auditPackSchedule.findUnique({
    where: { orgId: user.orgId },
  });
  return NextResponse.json({
    enabled: schedule?.enabled ?? false,
    cadence: schedule?.cadence ?? "monthly",
    framework: schedule?.framework ?? null,
    recipients: schedule?.recipients ?? [],
    lastRunAt: schedule?.lastRunAt ?? null,
  });
}

/** Save the org's audit-pack email schedule (Admin, audited). */
export async function POST(req: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { enabled, cadence, framework, recipients } = parsed.data;

  // Enabling scheduled delivery of the paid Audit Pack requires the governance
  // feature; disabling is always allowed (a lapsed org can still turn it off).
  if (enabled && !(await hasPlanFeature(user.orgId, "governance"))) {
    return NextResponse.json({ error: "Upgrade required" }, { status: 403 });
  }

  const schedule = await prisma.auditPackSchedule.upsert({
    where: { orgId: user.orgId },
    update: { enabled, cadence, framework, recipients },
    create: { orgId: user.orgId, enabled, cadence, framework, recipients },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "audit-pack-schedule.save",
      target: enabled ? cadence : "disabled",
    },
  });

  return NextResponse.json({ ok: true, schedule });
}
