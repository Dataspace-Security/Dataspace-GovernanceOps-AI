import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { getPolicyCatalogEntry } from "@/content/sebi-policy-catalog";
import { draftPolicyContent } from "@/lib/sebi/policy-register";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Generate (or regenerate) a policy document with AI — grounded in the org's
 *  company structure; falls back to a grounded rule draft when AI is off. */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }
  const { key } = await params;
  const entry = getPolicyCatalogEntry(key);
  if (!entry) {
    return NextResponse.json({ error: "Unknown policy" }, { status: 404 });
  }

  const { content, mode } = await draftPolicyContent(entry, orgId);
  const doc = await prisma.sebiPolicyDocument.upsert({
    where: { orgId_policyKey: { orgId, policyKey: key } },
    create: {
      orgId,
      policyKey: key,
      title: entry.title,
      source: "generated",
      content,
      generatedMode: mode,
      status: "draft",
      createdById: user.id,
    },
    update: {
      source: "generated",
      content,
      generatedMode: mode,
      fileUrl: null,
      fileName: null,
      mime: null,
      status: "draft",
      // A fresh draft has no meaningful review date — clear any stale one so it
      // isn't flagged "review overdue".
      reviewDueAt: null,
      version: { increment: 1 },
    },
  });
  await writeAudit(user.id, "sebi.policy.generate", doc.id, {
    policyKey: key,
    mode,
  });
  return NextResponse.json({ id: doc.id, mode, status: doc.status });
import { hasPlanFeature } from "@/lib/billing";
}
