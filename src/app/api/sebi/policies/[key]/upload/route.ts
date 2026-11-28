import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { getPolicyCatalogEntry } from "@/content/sebi-policy-catalog";
import {
  putEvidenceFile,
  deleteEvidenceFile,
  isAllowedType,
  contentTypeFor,
  MAX_EVIDENCE_BYTES,
} from "@/lib/compliance/storage";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Upload an existing policy document (multipart). Stored via the tenant-scoped
 *  storage backend; bytes are served only by the authenticated GET route. */
export async function POST(
  req: Request,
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

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File)) {
    return NextResponse.json({ error: "Invalid file" }, { status: 422 });
  }
  if (!isAllowedType(file.name)) {
    return NextResponse.json(
      { error: "Unsupported file type" },
      { status: 422 },
    );
  }
  if (file.size > MAX_EVIDENCE_BYTES) {
    return NextResponse.json(
      { error: "File too large (max 10 MB)" },
      { status: 422 },
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const { key: storageKey } = await putEvidenceFile(
    `policy/${orgId}/${key}`,
    file.name,
    bytes,
  );

  // Replacing an existing uploaded doc — best-effort remove the old blob.
  const existing = await prisma.sebiPolicyDocument.findUnique({
    where: { orgId_policyKey: { orgId, policyKey: key } },
  });
  if (existing?.source === "uploaded" && existing.fileUrl) {
    await deleteEvidenceFile(existing.fileUrl);
  }

  const doc = await prisma.sebiPolicyDocument.upsert({
    where: { orgId_policyKey: { orgId, policyKey: key } },
    create: {
      orgId,
      policyKey: key,
      title: entry.title,
      source: "uploaded",
      fileUrl: storageKey,
      fileName: file.name,
      mime: contentTypeFor(file.name),
      status: "draft",
      createdById: user.id,
    },
    update: {
      source: "uploaded",
      fileUrl: storageKey,
      fileName: file.name,
      mime: contentTypeFor(file.name),
      content: null,
      generatedMode: null,
      status: "draft",
      // A freshly replaced doc reverts to draft — drop any stale review date.
      reviewDueAt: null,
      version: { increment: 1 },
    },
  });
  await writeAudit(user.id, "sebi.policy.upload", doc.id, {
    policyKey: key,
    fileName: file.name,
  });
  return NextResponse.json({ id: doc.id, fileName: file.name });
import { hasPlanFeature } from "@/lib/billing";
}
