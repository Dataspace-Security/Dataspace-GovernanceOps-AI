import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { mrMinutesFallback, type MrMinutesInput } from "@/lib/iso/mr-minutes";
import { draftMrMinutes } from "@/lib/iso/ai";
import { buildMrMinutesPdf } from "@/lib/iso/mr-minutes-pdf";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/** Assemble the minutes input for a review the caller's org owns. Null if not. */
async function assembleMinutesInput(
  orgId: string,
  reviewId: string,
): Promise<{ input: MrMinutesInput; heldOn: string | null } | null> {
  const [org, review] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
    prisma.isoManagementReview.findUnique({
      where: { id: reviewId },
      include: { items: { orderBy: { id: "asc" } } },
    }),
  ]);
  if (!review || review.orgId !== orgId) return null;

  const heldOn = iso(review.heldOn);
  const input: MrMinutesInput = {
    orgName: org?.name ?? "Organisation",
    heldOn,
    attendees: review.attendees,
    inputs: (review.inputs ?? {}) as Record<string, boolean>,
    items: review.items.map((it) => ({
      kind: it.kind,
      text: it.text,
      ownerRole: it.ownerRole,
      dueDate: iso(it.dueDate),
      status: it.status,
    })),
  };
  return { input, heldOn };
}

/** Deterministic management review minutes (clause 9.3) as a PDF. Entitlement-gated. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json(
      { error: "ISO/IEC 27001 is not part of your plan." },
      { status: 403 },
    );
  }
  const { id } = await params;
  const assembled = await assembleMinutesInput(orgId, id);
  if (!assembled) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const minutes = mrMinutesFallback(assembled.input);
  const pdf = await buildMrMinutesPdf({
    org: assembled.input.orgName,
    generatedAt: new Date().toISOString(),
    heldOn: assembled.heldOn,
    attendees: assembled.input.attendees,
    minutes,
  });

  await writeAudit(user.id, "iso.review.minutes.export", id, { orgId });
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="management-review-minutes.pdf"`,
    },
  });
}

/** AI-refined management review minutes preview (prose only; key-optional). */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json(
      { error: "ISO/IEC 27001 is not part of your plan." },
      { status: 403 },
    );
  }
  const { id } = await params;
  const assembled = await assembleMinutesInput(orgId, id);
  if (!assembled) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const { minutes, ai } = await draftMrMinutes(assembled.input);

  await writeAudit(user.id, "iso.review.minutes.draft", id, { orgId, ai });
  return NextResponse.json({ ok: true, minutes, ai });
import { hasPlanFeature } from "@/lib/billing";
}
