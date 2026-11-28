import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { getPolicyCatalogEntry } from "@/content/sebi-policy-catalog";
import {
  readEvidenceFile,
  deleteEvidenceFile,
  contentTypeFor,
} from "@/lib/compliance/storage";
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

async function gate(orgIdNeeded = true) {
  const { user, orgId } = await requireOrg();
  if (orgIdNeeded && !(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return {
      error: "SEBI CSCRF is not part of your plan.",
      status: 403 as const,
    };
  }
  return { user, orgId };
}

/** Serve the policy document: generated → branded PDF/DOCX; uploaded → original. */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const g = await gate();
  if ("error" in g)
    return NextResponse.json({ error: g.error }, { status: g.status });
  const { orgId } = g;
  const { key } = await params;
  const doc = await prisma.sebiPolicyDocument.findUnique({
    where: { orgId_policyKey: { orgId, policyKey: key } },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const fileBase = `policy-${key}`;

  if (doc.source === "uploaded") {
    if (!doc.fileUrl)
      return NextResponse.json({ error: "No file" }, { status: 404 });
    let bytes: Buffer;
    try {
      bytes = await readEvidenceFile(doc.fileUrl);
    } catch {
      return NextResponse.json({ error: "File missing" }, { status: 404 });
    }
    const name = doc.fileName ?? `${fileBase}`;
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "content-type": doc.mime ?? contentTypeFor(name),
        "content-disposition": `inline; filename="${name.replace(/"/g, "")}"`,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  }

  // Generated → render the framework-branded document on the fly.
  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    select: { name: true },
  });
  const input = {
    title: doc.title,
    framework: "sebi_cscrf" as const,
    company: org?.name ?? "Organisation",
    dateStr: fmtDate(doc.updatedAt),
    contentMarkdown: doc.content ?? "",
  };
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

/** Update owner / review date / lifecycle status. Approving auto-schedules the
 *  next review (annual) when no explicit date is supplied. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const g = await gate();
  if ("error" in g)
    return NextResponse.json({ error: g.error }, { status: g.status });
  const { user, orgId } = g;
  const { key } = await params;
  if (!getPolicyCatalogEntry(key))
    return NextResponse.json({ error: "Unknown policy" }, { status: 404 });

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  const existing = await prisma.sebiPolicyDocument.findUnique({
    where: { orgId_policyKey: { orgId, policyKey: key } },
  });
  if (!existing)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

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
  // On approval, (re)schedule the next annual review when the caller didn't set
  // a date and the current one is missing or already in the past — so a policy
  // re-approved after a review cycle isn't left flagged overdue forever.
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

  const doc = await prisma.sebiPolicyDocument.update({
    where: { orgId_policyKey: { orgId, policyKey: key } },
    data,
  });
  await writeAudit(user.id, "sebi.policy.update", doc.id, {
    policyKey: key,
    status: doc.status,
  });
  return NextResponse.json({ id: doc.id, status: doc.status });
}

/** Remove a policy document (and its uploaded blob, if any). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const g = await gate();
  if ("error" in g)
    return NextResponse.json({ error: g.error }, { status: g.status });
  const { user, orgId } = g;
  const { key } = await params;
  const existing = await prisma.sebiPolicyDocument.findUnique({
    where: { orgId_policyKey: { orgId, policyKey: key } },
  });
  if (!existing)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.source === "uploaded" && existing.fileUrl) {
    await deleteEvidenceFile(existing.fileUrl);
  }
  await prisma.sebiPolicyDocument.delete({
    where: { orgId_policyKey: { orgId, policyKey: key } },
  });
  await writeAudit(user.id, "sebi.policy.delete", existing.id, {
    policyKey: key,
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
