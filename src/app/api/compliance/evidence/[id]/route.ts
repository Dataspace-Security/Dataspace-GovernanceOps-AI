import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authorizeAssessmentEdit } from "@/lib/compliance/edit-access";
import { writeAudit } from "@/lib/audit";
import { deleteEvidenceFile } from "@/lib/compliance/storage";

const patchSchema = z.object({
  status: z.enum(["pending", "uploaded", "verified", "rejected"]),
});

/** Load the evidence and authorize the caller to edit its assessment
 * (org member, engaged consultant, or Super Admin). */
async function loadAndAuthorize(evidenceId: string) {
  const ev = await prisma.evidence.findUnique({
    where: { id: evidenceId },
    select: {
      id: true,
      kind: true,
      fileUrl: true,
      item: { select: { assessment: { select: { orgId: true } } } },
    },
  });
  if (!ev) return { error: 404 as const };
  const auth = await authorizeAssessmentEdit(ev.item.assessment.orgId);
  if ("error" in auth) return { error: auth.status };
  return { ev, user: auth.user };
}

/** Verify / reject (or reset) a piece of evidence. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const owned = await loadAndAuthorize(id);
  if ("error" in owned) {
    return NextResponse.json({ error: "No access" }, { status: owned.error });
  }
  const { user } = owned;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  await prisma.evidence.update({
    where: { id },
    data: { status: parsed.data.status },
  });
  await writeAudit(user.id, "compliance.evidence.status", id, {
    status: parsed.data.status,
  });
  return NextResponse.json({ ok: true, status: parsed.data.status });
}

/** Remove evidence. */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const owned = await loadAndAuthorize(id);
  if ("error" in owned) {
    return NextResponse.json({ error: "No access" }, { status: owned.error });
  }
  const { user } = owned;
  await prisma.evidence.delete({ where: { id } });
  if (owned.ev.kind === "file" && owned.ev.fileUrl) {
    await deleteEvidenceFile(owned.ev.fileUrl);
  }
  await writeAudit(user.id, "compliance.evidence.delete", id, {});
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
