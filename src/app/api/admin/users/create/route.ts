import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAdminApi, isSuper } from "@/lib/admin";
import { recordInitialConsent } from "@/lib/consent";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  role: z
    .enum(["MEMBER", "ADMIN", "CONSULTANT", "SUPER_ADMIN"])
    .default("ADMIN"),
  orgId: z.string().optional(),
  password: z.string().min(8),
  markVerified: z.boolean().default(true),
});

export async function POST(req: Request) {
  const auth = await requireAdminApi("ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user: admin } = auth;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const email = data.email.toLowerCase();

  // Scope rules: Org Admins can only create within their own org and cannot
  // mint Super Admins; Super Admins can do anything.
  let orgId = data.orgId || null;
  if (!isSuper(admin.role)) {
    orgId = admin.orgId ?? null;
    // Consultants are cross-tenant; only a Super Admin may mint them or a Super.
    if (data.role === "SUPER_ADMIN" || data.role === "CONSULTANT") {
      return NextResponse.json(
        { error: "Only a Super Admin can create that role" },
        { status: 403 },
      );
    }
  }
  // A consultant isn't a member of any org — they reach clients via engagements.
  if (data.role === "CONSULTANT") orgId = null;

  if (await prisma.user.findUnique({ where: { email } })) {
    return NextResponse.json(
      { error: "A user with this email already exists" },
      { status: 409 },
    );
  }

  const passwordHash = await bcrypt.hash(data.password, 12);

  const created = await prisma.user.create({
    data: {
      name: data.name,
      email,
      passwordHash,
      role: data.role,
      orgId,
      consentAt: new Date(),
      emailVerified: data.markVerified ? new Date() : null,
    },
  });

  await recordInitialConsent(created.id);

  await writeAudit(admin.id, "user.create", created.id, {
    role: data.role,
    orgId,
  });

  return NextResponse.json({ ok: true, userId: created.id });
}
