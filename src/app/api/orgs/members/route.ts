import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { writeAudit } from "@/lib/audit";
import { guardWrite } from "@/lib/api-guard";
import { canRemoveUser } from "@/lib/rbac";
import { roleRank } from "@/lib/utils";
import type { Role } from "@prisma/client";

/**
 * DELETE /api/orgs/members
 * Admin-only: remove a member from the org.
 * Body: { userId }
 *
 * Rules:
 * - Cannot remove yourself
 * - Cannot remove SUPER_ADMIN
 * - Only ADMIN+ can remove ADMIN-level members (and only SUPER_ADMIN can remove them)
 */
export async function DELETE(req: Request) {
  const user = await requireRole("ADMIN");
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }

  // Body-size + rate-limit guard
  const writeGuard = guardWrite(req, "orgs:members:delete", user.id, 20);
  if (writeGuard) return writeGuard;

  const schema = z.object({
    userId: z.string().min(1),
  });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const { userId: targetId } = parsed.data;

  if (targetId === user.id) {
    return NextResponse.json(
      { error: "Cannot remove yourself from the organisation" },
      { status: 400 },
    );
  }

  const target = await prisma.user.findUnique({
    where: { id: targetId },
    select: { id: true, orgId: true, role: true, email: true },
  });

  if (!target || target.orgId !== user.orgId) {
    return NextResponse.json(
      { error: "User not found in this organisation" },
      { status: 404 },
    );
  }

  // RBAC: reuse shared helper so behaviour stays in sync
  if (!canRemoveUser(user.role as Role, target.role as Role)) {
    if (target.role === "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Cannot remove a SUPER_ADMIN" },
        { status: 403 },
      );
    }
    if (target.role === "ADMIN" && roleRank[user.role] < roleRank.ADMIN) {
      return NextResponse.json(
        { error: "Only ADMIN or above can remove ADMIN-level members" },
        { status: 403 },
      );
    }
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.user.delete({ where: { id: targetId } });

  await writeAudit(user.id, "org.member_removed", targetId, {
    removedEmail: target.email,
    removedRole: target.role,
    orgId: user.orgId,
  });

  return NextResponse.json({ ok: true, message: "Member removed" });
}

/**
 * GET /api/orgs/members
 * List all members of the org (admins see full list; members can see their own org).
 */
export async function GET() {
  const user = await requireRole("MEMBER");
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }

  const members = await prisma.user.findMany({
    where: { orgId: user.orgId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      orgId: true,
      createdAt: true,
      // passwordHash intentionally omitted
    },
    orderBy: { createdAt: "asc" },
  });

  // Non-admins should not see SUPER_ADMIN entries (role enumeration guard)
  const isAdmin = ["ADMIN", "SUPER_ADMIN"].includes(user.role);
  const filtered = isAdmin
    ? members
    : members.filter((m) => m.role !== "SUPER_ADMIN");

  return NextResponse.json({ members: filtered });
import { hasPlanFeature } from "@/lib/billing";
}
