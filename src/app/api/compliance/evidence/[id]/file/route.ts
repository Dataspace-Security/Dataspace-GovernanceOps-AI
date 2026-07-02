import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { readEvidenceFile, contentTypeFor } from "@/lib/compliance/storage";

/** Stream a stored evidence file — tenant-scoped (no public bucket URLs). */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { orgId } = await requireOrg();
  const { id } = await params;

  const ev = await prisma.evidence.findUnique({
    where: { id },
    select: {
      kind: true,
      fileUrl: true,
      fileName: true,
      item: { select: { assessment: { select: { orgId: true } } } },
    },
  });
  if (!ev || ev.item.assessment.orgId !== orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (ev.kind !== "file" || !ev.fileUrl) {
    return NextResponse.json({ error: "No file" }, { status: 404 });
  }

  let bytes: Buffer;
  try {
    bytes = await readEvidenceFile(ev.fileUrl);
  } catch {
    return NextResponse.json({ error: "File missing" }, { status: 404 });
  }

  const fileName = ev.fileName ?? "evidence";
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "content-type": contentTypeFor(fileName),
      "content-disposition": `inline; filename="${fileName.replace(/"/g, "")}"`,
      "cache-control": "private, no-store",
    },
  });
}
