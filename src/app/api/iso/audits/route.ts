import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  title: z.string().trim().min(1).max(200),
  scope: z.string().trim().min(1).max(2000),
  criteria: z.string().trim().max(1000).optional().nullable(),
  auditorName: z.string().trim().max(200).optional().nullable(),
  scheduledDate: z.string().trim().optional().nullable(),
  year: z.number().int().min(2000).max(2100).optional(),
});

/** Create an internal audit, ensuring an audit programme exists for the year. */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  const year =
    d.year ??
    (d.scheduledDate
      ? new Date(d.scheduledDate).getUTCFullYear()
      : new Date().getUTCFullYear());

  // Ensure a programme for the year (one per org-year).
  let program = await prisma.isoAuditProgram.findFirst({
    where: { orgId, year },
    select: { id: true },
  });
  if (!program) {
    program = await prisma.isoAuditProgram.create({
      data: {
        orgId,
        year,
        objective: `Internal audit programme ${year} — verify ISMS conformity and effectiveness.`,
      },
      select: { id: true },
    });
  }

  const audit = await prisma.isoAudit.create({
    data: {
      orgId,
      programId: program.id,
      title: d.title,
      scope: d.scope,
      criteria: d.criteria || null,
      auditorName: d.auditorName || null,
      scheduledDate: d.scheduledDate ? new Date(d.scheduledDate) : null,
    },
  });
  await writeAudit(user.id, "iso.audit.create", audit.id, { orgId, year });
  return NextResponse.json({ ok: true, id: audit.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
