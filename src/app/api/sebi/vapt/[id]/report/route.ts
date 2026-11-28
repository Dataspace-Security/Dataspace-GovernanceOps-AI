import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import {
  putEvidenceFile,
  readEvidenceFile,
  deleteEvidenceFile,
  isAllowedType,
  contentTypeFor,
  MAX_EVIDENCE_BYTES,
} from "@/lib/compliance/storage";

export const dynamic = "force-dynamic";

/** Resolve the VAPT engagement for the current org, or null. */
async function loadOwned(id: string, orgId: string) {
  return prisma.sebiVaptEngagement.findFirst({
    where: { id, orgId },
    select: { id: true, reportFileKey: true, reportFileName: true },
  });
}

/**
 * Stream the uploaded VAPT report — tenant-scoped, no public bucket URL.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { orgId } = await requireOrg();
  const { id } = await params;

  const eng = await loadOwned(id, orgId);
  if (!eng || !eng.reportFileKey) {
    return NextResponse.json({ error: "No report on file" }, { status: 404 });
  }

  let bytes: Buffer;
  try {
    bytes = await readEvidenceFile(eng.reportFileKey);
  } catch {
    return NextResponse.json({ error: "File missing" }, { status: 404 });
  }

  const fileName = eng.reportFileName ?? "vapt-report";
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "content-type": contentTypeFor(fileName),
      "content-disposition": `inline; filename="${fileName.replace(/"/g, "")}"`,
      "cache-control": "private, no-store",
    },
  });
}

/**
 * Upload (or replace) the VAPT report document (multipart, field "file").
 * Size- and type-gated; the old file is best-effort deleted on replace.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }

  const eng = await loadOwned(id, orgId);
  if (!eng) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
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
  const { key } = await putEvidenceFile(`vapt/${id}`, file.name, bytes);

  // Replace: drop the previous file once the new one is persisted.
  if (eng.reportFileKey) await deleteEvidenceFile(eng.reportFileKey);

  await prisma.sebiVaptEngagement.update({
    where: { id },
    data: {
      reportFileName: file.name,
      reportFileKey: key,
      reportUploadedAt: new Date(),
    },
  });
  await writeAudit(user.id, "sebi.vapt.report.upload", id, {
    orgId,
    fileName: file.name,
  });
  return NextResponse.json({ ok: true, fileName: file.name });
}

/** Remove the uploaded VAPT report (deletes the file + clears the fields). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  const eng = await loadOwned(id, orgId);
  if (!eng) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (eng.reportFileKey) await deleteEvidenceFile(eng.reportFileKey);

  await prisma.sebiVaptEngagement.update({
    where: { id },
    data: { reportFileName: null, reportFileKey: null, reportUploadedAt: null },
  });
  await writeAudit(user.id, "sebi.vapt.report.remove", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
