import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { hasPlanFeature } from "@/lib/billing";
import { emailAuditPack } from "@/lib/compliance/audit-pack-mailer";

const schema = z.object({
  recipients: z.array(z.string().email().max(200)).max(20).optional(),
});

/**
 * Send the Audit Pack now (Admin). Uses the provided recipients, else the saved
 * schedule's. Dev-logs when no email key is configured.
 */
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  // The Audit Pack is a paid (governance) deliverable — gate emailing it too.
  if (!(await hasPlanFeature(user.orgId, "governance"))) {
    return NextResponse.json({ error: "Upgrade required" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }

  const schedule = await prisma.auditPackSchedule.findUnique({
    where: { orgId: user.orgId },
  });
  const recipients = parsed.data.recipients?.length
    ? parsed.data.recipients
    : (schedule?.recipients ?? []);
  if (recipients.length === 0) {
    return NextResponse.json(
      { error: "No recipients configured" },
      { status: 422 },
    );
  }

  const result = await emailAuditPack(
    user.orgId,
    recipients,
    schedule?.framework ?? null,
  );
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "audit-pack.email-now",
      target: `${recipients.length} recipient(s)`,
    },
  });

  return NextResponse.json({
    ok: true,
    sent: recipients.length,
    dev: "dev" in result,
  });
}
