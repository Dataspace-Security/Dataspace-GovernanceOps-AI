import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi, isSuper } from "@/lib/admin";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  userId: z.string().min(1),
  role: z.enum(["MEMBER", "ADMIN", "CONSULTANT", "SUPER_ADMIN"]),
});

export async function PATCH(req: Request) {
  const auth = await requireAdminApi("ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user } = auth;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { userId, role } = parsed.data;

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Org admins may only manage users in their own org, and cannot mint Super Admins.
  if (!isSuper(user.role)) {
    if (target.orgId !== user.orgId) {
      return NextResponse.json({ error: "Out of scope" }, { status: 403 });
    }
    if (role === "SUPER_ADMIN" || role === "CONSULTANT") {
      return NextResponse.json({ error: "Not allowed" }, { status: 403 });
    }
  }

  // A consultant has no home org — clear it when promoting to consultant.
  const data = role === "CONSULTANT" ? { role, orgId: null } : { role };

  await prisma.user.update({ where: { id: userId }, data });
  await writeAudit(user.id, "user.role.update", userId, {
    from: target.role,
    to: role,
  });

  return NextResponse.json({ ok: true });
}
