import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { isoPolicyByKey } from "@/content/iso-policy-catalog";
import { buildPolicyPdf, buildPolicyDocx } from "@/lib/ai/policy-pdf";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const fmtDate = (d: Date) =>
  `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;

/** Render the policy as a branded PDF (default) or DOCX from its markdown body. */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { key } = await params;
  const doc = await prisma.isoPolicyDocument.findUnique({
    where: { orgId_policyKey: { orgId, policyKey: key } },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    select: { name: true },
  });
  const input = {
    title: doc.title,
    framework: "iso_27001" as const,
    company: org?.name ?? "Organisation",
    dateStr: fmtDate(doc.updatedAt),
    contentMarkdown: doc.content ?? "",
  };
  const fileBase = `iso-policy-${key}`;
  const format = new URL(req.url).searchParams.get("format") ?? "pdf";
  if (format === "docx") {
    const buf = buildPolicyDocx(input);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "content-type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "content-disposition": `attachment; filename="${fileBase}.docx"`,
        "cache-control": "private, no-store",
      },
    });
  }
  const bytes = await buildPolicyPdf(input);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${fileBase}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}

const patchSchema = z.object({
  ownerName: z.string().max(200).nullable().optional(),
  reviewDueAt: z.string().datetime().nullable().optional(),
  status: z.enum(["draft", "in_review", "approved", "needs_update"]).optional(),
});

/** Update owner / review date / status; approving auto-schedules an annual review. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { key } = await params;
  if (!isoPolicyByKey.get(key)) {
    return NextResponse.json({ error: "Unknown policy" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const existing = await prisma.isoPolicyDocument.findUnique({
    where: { orgId_policyKey: { orgId, policyKey: key } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const data: {
    ownerName?: string | null;
    reviewDueAt?: Date | null;
    status?: "draft" | "in_review" | "approved" | "needs_update";
  } = {};
  if (parsed.data.ownerName !== undefined)
    data.ownerName = parsed.data.ownerName;
  if (parsed.data.reviewDueAt !== undefined)
    data.reviewDueAt = parsed.data.reviewDueAt
      ? new Date(parsed.data.reviewDueAt)
      : null;
  if (parsed.data.status) data.status = parsed.data.status;
  const dueStale =
    !existing.reviewDueAt || existing.reviewDueAt.getTime() < Date.now();
  if (
    parsed.data.status === "approved" &&
    parsed.data.reviewDueAt === undefined &&
    dueStale
  ) {
    const due = new Date();
    due.setFullYear(due.getFullYear() + 1);
    data.reviewDueAt = due;
  }

  const doc = await prisma.isoPolicyDocument.update({
    where: { orgId_policyKey: { orgId, policyKey: key } },
    data,
  });
  await writeAudit(user.id, "iso.policy.update", doc.id, {
    orgId,
    policyKey: key,
    status: doc.status,
  });
  return NextResponse.json({ ok: true, status: doc.status });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { key } = await params;
  const existing = await prisma.isoPolicyDocument.findUnique({
    where: { orgId_policyKey: { orgId, policyKey: key } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoPolicyDocument.delete({
    where: { orgId_policyKey: { orgId, policyKey: key } },
  });
  await writeAudit(user.id, "iso.policy.delete", existing.id, {
    orgId,
    policyKey: key,
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
