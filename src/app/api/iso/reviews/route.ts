import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  heldOn: z.string().trim().min(1),
  attendees: z.string().trim().min(1).max(2000),
  inputs: z.record(z.string(), z.boolean()).default({}),
  decisions: z.array(z.string().trim().min(1).max(1000)).max(50).default([]),
  actions: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(1000),
        ownerRole: z.string().trim().max(120).optional().nullable(),
        dueDate: z.string().trim().optional().nullable(),
      }),
    )
    .max(50)
    .default([]),
});

/** Create a management review (clause 9.3) with its decisions + actions. */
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
  const review = await prisma.isoManagementReview.create({
    data: {
      orgId,
      heldOn: new Date(d.heldOn),
      attendees: d.attendees,
      inputs: d.inputs,
      items: {
        create: [
          ...d.decisions.map((text) => ({ kind: "decision", text })),
          ...d.actions.map((a) => ({
            kind: "action",
            text: a.text,
            ownerRole: a.ownerRole || null,
            dueDate: a.dueDate ? new Date(a.dueDate) : null,
          })),
        ],
      },
    },
  });
  await writeAudit(user.id, "iso.review.create", review.id, { orgId });
  return NextResponse.json({ ok: true, id: review.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
