import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature } from "@/lib/billing";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

// Per-org triage of a regulatory update: acknowledge / snooze / dismiss.
// Org-scoped, gated to the same `monitoring` feature as the feed, and audited.

const schema = z
  .object({
    action: z.enum(["acknowledge", "snooze", "dismiss"]),
    snoozedUntil: z.string().datetime().optional(),
  })
  .refine(
    (d) => d.action !== "snooze" || !!d.snoozedUntil,
    "snoozedUntil is required when snoozing",
  )
  .refine(
    (d) =>
      d.action !== "snooze" ||
      (d.snoozedUntil
        ? new Date(d.snoozedUntil).getTime() > Date.now()
        : false),
    "snoozedUntil must be in the future",
  );

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasPlanFeature(orgId, "monitoring"))) {
    return NextResponse.json({ error: "Upgrade required" }, { status: 403 });
  }
  const { id } = await params;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 422 },
    );
  }
  const { action, snoozedUntil } = parsed.data;

  const update = await prisma.regulatoryUpdate.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!update) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const snooze =
    action === "snooze" && snoozedUntil ? new Date(snoozedUntil) : null;

  // Upsert on the (orgId, updateId) unique key — idempotent under concurrent calls.
  const ack = await prisma.regulatoryUpdateAck.upsert({
    where: { orgId_updateId: { orgId, updateId: id } },
    update: { ackState: action, snoozedUntil: snooze },
    create: { orgId, updateId: id, ackState: action, snoozedUntil: snooze },
    select: { ackState: true, snoozedUntil: true },
  });

  await writeAudit(user.id, "regwatch.acknowledge", id, {
    orgId,
    ackState: ack.ackState,
    snoozedUntil: ack.snoozedUntil?.toISOString() ?? null,
  });

  return NextResponse.json({
    ackState: ack.ackState,
    snoozedUntil: ack.snoozedUntil?.toISOString() ?? null,
  });
}
