import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin";
import { writeAudit } from "@/lib/audit";

/**
 * Revoke an external auditor's access in the admin's own org: removes all their
 * AuditorScope rows (the account + any findings are preserved for the audit
 * trail; with no scope the auditor lands on an empty /auditor portal). Org Admin+.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  const auth = await requireAdminApi("ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const user = auth.user;
  const orgId = user.orgId;
  if (!orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }
  const { userId } = await params;

  // Only an auditor belonging to THIS org may be revoked here.
  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, orgId: true, role: true },
  });
  if (!target || target.orgId !== orgId || target.role !== "EXTERNAL_AUDITOR") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.auditorScope.deleteMany({ where: { userId, orgId } });
  await writeAudit(user.id, "auditor.revoke", userId, { orgId });
  return NextResponse.json({ ok: true });
}
