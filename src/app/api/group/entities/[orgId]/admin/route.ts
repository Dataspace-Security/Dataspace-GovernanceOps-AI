import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireGroupScope } from "@/lib/group/scope";
import { assertManaged } from "@/lib/group/scope-rules";
import { generateTempPassword } from "@/lib/group/franchise-admin";
import { recordInitialConsent } from "@/lib/consent";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  email: z.string().email().max(200),
  name: z.string().min(1).max(120).optional(),
});

/**
 * Seed or RE-ISSUE a franchise login for a managed sub-tenant. Because no email
 * service is wired, the franchise can't self-reset — so the brand (which owns +
 * pays for the sub-tenant) can re-issue a one-time temp password here:
 *  - email not seen before        → create the first ADMIN
 *  - email belongs to THIS org    → reset that user's password (recovery)
 *  - email belongs to another org → 409 (never touch another tenant's user)
 * `assertManaged` first; audited. Temp password returned once; shared out-of-band.
 */
export async function POST(
  req: Request,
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

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const email = parsed.data.email.toLowerCase();
  const name = parsed.data.name?.trim() || email.split("@")[0];

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, orgId: true },
  });
  if (existing && existing.orgId !== orgId) {
    return NextResponse.json(
      { error: "That email belongs to another organisation" },
      { status: 409 },
    );
  }

  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 12);

  let mode: "create" | "reset";
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash, role: "ADMIN", emailVerified: new Date() },
    });
    mode = "reset";
  } else {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "ADMIN",
        orgId,
        consentAt: new Date(),
        emailVerified: new Date(),
      },
    });
    await recordInitialConsent(user.id);
    mode = "create";
  }

  await writeAudit(
    scope.userId,
    mode === "reset" ? "group.entity.admin.reset" : "group.entity.admin.invite",
    orgId,
    { email, brandOrgId: scope.brandOrgId },
  );

  return NextResponse.json({ ok: true, mode, admin: { email, tempPassword } });
}
