import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authorizeAssessmentEdit } from "@/lib/compliance/edit-access";
import { writeAudit } from "@/lib/audit";
import {
  putEvidenceFile,
  isAllowedType,
  MAX_EVIDENCE_BYTES,
} from "@/lib/compliance/storage";

const linkSchema = z.object({
  kind: z.literal("link"),
  url: z.string().url().max(2000),
  note: z.string().max(1000).optional(),
});

/**
 * Attach evidence to a checklist item — a link (JSON) or an uploaded file
 * (multipart). Files are persisted via the storage backend; `fileUrl` holds the
 * opaque storage key and the bytes are served by the authenticated download
 * route. Size- and type-gated.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: itemId } = await params;

    const item = await prisma.assessmentItem.findUnique({
      where: { id: itemId },
      select: { id: true, assessment: { select: { orgId: true } } },
    });
    if (!item)
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    const auth = await authorizeAssessmentEdit(item.assessment.orgId);
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { user } = auth;
    const orgId = item.assessment.orgId;

    const contentType = req.headers.get("content-type") ?? "";
    let data: {
      kind: "file" | "link";
      url?: string;
      fileName?: string;
      fileUrl?: string;
      note?: string;
    };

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
      const { key } = await putEvidenceFile(itemId, file.name, bytes);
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

    const evidence = await prisma.evidence.create({
      data: {
        assessmentItemId: itemId,
        kind: data.kind,
        url: data.url ?? null,
        fileName: data.fileName ?? null,
        fileUrl: data.fileUrl ?? null,
        note: data.note ?? null,
        status: "uploaded",
        uploadedBy: user.id,
      },
    });

    await writeAudit(user.id, "compliance.evidence.add", evidence.id, {
      orgId,
      itemId,
      kind: data.kind,
    });
    return NextResponse.json({ evidenceId: evidence.id, status: "uploaded" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    console.error("[evidence] POST failed:", message, err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
