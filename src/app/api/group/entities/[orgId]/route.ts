import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireGroupScope } from "@/lib/group/scope";
import { assertManaged } from "@/lib/group/scope-rules";
import { writeAudit } from "@/lib/audit";

/**
 * Remove a franchise sub-tenant from the brand's group oversight: ends the
 * engagement (read link) only — it does NOT delete the franchise org or its
 * data. `assertManaged` first, so a brand can never end an engagement it doesn't
 * hold. Audited.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ orgId: string }> },
) {
  const { orgId } = await params;
  const scope = await requireGroupScope();
  if (!scope.ok) {
    return NextResponse.json({ error: scope.error }, { status: scope.status });
  }
  if (!assertManaged(scope.managedOrgIds, orgId)) {
    return NextResponse.json(
      { error: "Not a managed entity" },
      { status: 403 },
    );
  }

  // Scope the write to THIS manager's own active engagement (defence in depth).
  const res = await prisma.clientEngagement.updateMany({
    where: {
      consultantUserId: scope.userId,
      clientOrgId: orgId,
      status: "active",
    },
    data: { status: "ended" },
  });
  // No active engagement matched — already removed (e.g. a double DELETE). Don't
  // report a false success or write a misleading audit entry.
  if (res.count === 0) {
    return NextResponse.json(
      { error: "Entity already removed" },
      { status: 404 },
    );
  }
  await writeAudit(scope.userId, "group.entity.remove", orgId, {
    brandOrgId: scope.brandOrgId,
  });

  return NextResponse.json({ ok: true });
}
