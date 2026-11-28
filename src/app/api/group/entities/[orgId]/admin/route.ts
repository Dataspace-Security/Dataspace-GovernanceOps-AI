import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requireGroupScope } from "@/lib/group/scope";
import { assertManaged } from "@/lib/group/scope-rules";
import { generateTempPassword } from "@/lib/group/franchise-admin";
import { recordInitialConsent } from "@/lib/consent";
import { writeAudit } from "@/lib/audit";
import { emailEnabled, sendEmail, invitationEmail } from "@/lib/mail";
import { validatePassword } from "@/lib/password-policy";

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
  const pwCheck = validatePassword(tempPassword);
  if (!pwCheck.ok) {
    return NextResponse.json(
      { error: "Internal error: generated password does not meet policy" },
      { status: 500 },
    );
  }
  const passwordHash = await bcrypt.hash(tempPassword, 12);

  // API-11: enforce seat limit before creating the user.
  const sub = await prisma.subscription.findUnique({
    where: { orgId },
    select: { planKey: true, seatsUsed: true },
  });
  if (sub) {
    const plan = await prisma.plan.findUnique({
      where: { key: sub.planKey },
      select: { seatLimit: true },
    });
    const seatLimit = plan?.seatLimit ?? 1;
    if (sub.seatsUsed >= seatLimit) {
      return NextResponse.json(
        {
          error: `Seat limit reached (${seatLimit}). Upgrade your plan to add more members.`,
          seatLimit,
          seatsUsed: sub.seatsUsed,
        },
        { status: 403 },
      );
    }
  }

  let mode: "create" | "reset";
  let userId: string;
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash, role: "ADMIN", emailVerified: true },
    });
    userId = existing.id;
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
        emailVerified: true,
      },
    });
    userId = user.id;
    await recordInitialConsent(user.id);
    mode = "create";

    // VER-02: create the Better Auth credential account.
    await prisma.account.create({
      data: {
        userId: user.id,
        type: "credential",
        provider: "credential",
        providerId: "credential",
        providerAccountId: user.id,
        accountId: user.id,
        password: passwordHash,
      },
    });
  }

  // Generate a verification token for a magic sign-in link.
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const token = randomBytes(32).toString("hex");
  await prisma.verificationToken.create({
    data: {
      identifier: email,
      token,
      userId,
      expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });
  const signupLink = `${base}/api/auth/verify?token=${token}`;

  // Resolve org name for the email.
  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    select: { name: true },
  });

  // Send team invitation email (best-effort).
  if (emailEnabled) {
    const { subject, html } = invitationEmail(
      name,
      org?.name ?? "your organisation",
      signupLink,
    );
    await sendEmail({ to: email, subject, html }).catch((e) =>
      console.error("[group/entities/admin] invitation email failed", e),
    );
  }

  await writeAudit(
    scope.userId,
    mode === "reset" ? "group.entity.admin.reset" : "group.entity.admin.invite",
    orgId,
    { email, brandOrgId: scope.brandOrgId },
  );

  return NextResponse.json({ ok: true, mode, admin: { email, tempPassword } });
}
