import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_CERT_STAGES } from "@/lib/iso/certification";
import { writeAudit } from "@/lib/audit";

const dateField = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v ? new Date(v) : null));

const schema = z.object({
  stage: z.enum(ISO_CERT_STAGES),
  certBody: z.string().trim().max(200).optional().nullable(),
  leadAuditor: z.string().trim().max(200).optional().nullable(),
  auditCycle: z.string().trim().max(100).optional().nullable(),
  certNumber: z.string().trim().max(100).optional().nullable(),
  certifiedAt: dateField,
  expiresAt: dateField,
  nextAuditDate: dateField,
});

/** Upsert the certification lifecycle + Certification Body register. */
export async function PATCH(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // A certified lifecycle stage publishes an "ISO 27001 Certified" badge on the
  // public Trust Center, so it must be backed by the certificate itself.
  if (
    (d.stage === "certified" ||
      d.stage === "surveillance" ||
      d.stage === "recertification") &&
    (!d.certBody || !d.certNumber || !d.certifiedAt)
  ) {
    return NextResponse.json(
      {
        error:
          "Record the certification body, certificate number and certification date before marking the ISMS as certified.",
      },
      { status: 422 },
    );
  }
  const data = {
    stage: d.stage,
    certBody: d.certBody || null,
    leadAuditor: d.leadAuditor || null,
    auditCycle: d.auditCycle || null,
    certNumber: d.certNumber || null,
    certifiedAt: d.certifiedAt,
    expiresAt: d.expiresAt,
    nextAuditDate: d.nextAuditDate,
  };
  await prisma.isoCertification.upsert({
    where: { orgId },
    update: data,
    create: { orgId, ...data },
  });
  await writeAudit(user.id, "iso.certification.save", orgId, {
    orgId,
    stage: d.stage,
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
