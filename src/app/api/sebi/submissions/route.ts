import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import {
  SUBMISSION_KIND_ORDER,
  type SubmissionKind,
} from "@/lib/sebi/submissions";

export const dynamic = "force-dynamic";

const AUTHORITIES = ["stock_exchanges_depositories", "basl", "sebi"] as const;

const schema = z.object({
  kind: z.enum(SUBMISSION_KIND_ORDER as [SubmissionKind, ...SubmissionKind[]]),
  periodLabel: z.string().min(1).max(120),
  reportingAuthority: z.enum(AUTHORITIES),
  dueAt: z.string().datetime().nullable().optional(),
  notes: z.string().max(8000).optional(),
});

/** Create a SEBI submission entry (tenant-scoped, entitlement-gated). */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 422 },
    );
  }
  const d = parsed.data;

  const submission = await prisma.sebiSubmission.create({
    data: {
      orgId,
      kind: d.kind,
      periodLabel: d.periodLabel,
      reportingAuthority: d.reportingAuthority,
      dueAt: d.dueAt ? new Date(d.dueAt) : null,
      notes: d.notes ?? null,
    },
    select: { id: true },
  });

  await writeAudit(user.id, "sebi.submission.create", submission.id, { orgId });
  return NextResponse.json({ ok: true, id: submission.id });
import { hasPlanFeature } from "@/lib/billing";
}
