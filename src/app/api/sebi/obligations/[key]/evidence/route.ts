import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { SEBI_OBLIGATION_KEYS } from "@/lib/sebi/obligations";
import {
  putEvidenceFile,
  deleteEvidenceFile,
  isAllowedType,
  MAX_EVIDENCE_BYTES,
} from "@/lib/compliance/storage";

export const dynamic = "force-dynamic";

const linkSchema = z.object({
  kind: z.literal("link"),
  url: z.string().url().max(2000),
  note: z.string().max(1000).optional(),
});

/**
 * Attach evidence to a SEBI obligation — a link (JSON) or an uploaded file
 * (multipart). The obligation tracking record is created on demand so evidence
 * can be filed before the obligation is marked complete. Tenant-scoped,
 * entitlement-gated, size- and type-limited; files persist via the shared
 * storage backend and are served by the authenticated download route.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  try {
    const { user, orgId } = await requireOrg();
    const { key: obligationKey } = await params;

    if (!SEBI_OBLIGATION_KEYS.has(obligationKey)) {
      return NextResponse.json(
        { error: "Unknown obligation" },
        { status: 404 },
      );
    }
    if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
      return NextResponse.json(
        { error: "SEBI CSCRF is not part of your plan." },
        { status: 403 },
      );
    }

    const contentType = req.headers.get("content-type") ?? "";
    let data: {
      kind: "file" | "link";
      url?: string;
      fileName?: string;
      fileUrl?: string;
      note?: string;
    };

    // Ensure a tracking record exists to anchor the evidence.
    const record = await prisma.sebiObligationRecord.upsert({
      where: { orgId_obligationKey: { orgId, obligationKey } },
      update: {},
      create: { orgId, obligationKey },
      select: { id: true },
    });

    if (contentType.includes("multipart/form-data")) {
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
      const { key } = await putEvidenceFile(
        `sebi-obligation/${record.id}`,
        file.name,
        bytes,
      );
      data = {
        kind: "file",
        fileName: file.name,
        fileUrl: key,
        note: (form.get("note") as string) || undefined,
      };
    } else {
      const parsed = linkSchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid request" }, { status: 422 });
      }
      data = { kind: "link", url: parsed.data.url, note: parsed.data.note };
    }

    const evidence = await prisma.sebiObligationEvidence.create({
      data: {
        recordId: record.id,
        kind: data.kind,
        url: data.url ?? null,
        fileName: data.fileName ?? null,
        fileUrl: data.fileUrl ?? null,
        note: data.note ?? null,
        status: "uploaded",
        uploadedBy: user.id,
      },
      select: { id: true },
    });

    await writeAudit(user.id, "sebi.obligation.evidence.add", evidence.id, {
      orgId,
      obligationKey,
      kind: data.kind,
    });
    return NextResponse.json({ evidenceId: evidence.id, status: "uploaded" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    console.error("[sebi-evidence] POST failed:", message, err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** Remove an evidence item from an obligation (tenant-scoped, audited). */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { key: obligationKey } = await params;
  const evidenceId = new URL(req.url).searchParams.get("evidenceId");
  if (!evidenceId) {
    return NextResponse.json({ error: "Missing evidenceId" }, { status: 422 });
  }

  // Resolve only within this org's record for the named obligation.
  const evidence = await prisma.sebiObligationEvidence.findFirst({
    where: {
      id: evidenceId,
      record: { orgId, obligationKey },
    },
    select: { id: true, fileUrl: true },
  });
  if (!evidence) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.sebiObligationEvidence.delete({ where: { id: evidence.id } });
  if (evidence.fileUrl) await deleteEvidenceFile(evidence.fileUrl);

  await writeAudit(user.id, "sebi.obligation.evidence.delete", evidence.id, {
    orgId,
    obligationKey,
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
