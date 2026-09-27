import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requireAdminApi, isSuper } from "@/lib/admin";
import { recordInitialConsent } from "@/lib/consent";
import { writeAudit } from "@/lib/audit";
import { emailEnabled, sendEmail, invitationEmail } from "@/lib/mail";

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
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const created = await prisma.user.create({
    data: {
      name: data.name,
      email,
      passwordHash,
      role: data.role,
      orgId,
      consentAt: new Date(),
      emailVerified: data.markVerified ?? false,
    },
    select: { id: true, email: true, name: true, orgId: true, role: true },
  });

  // Create a Better Auth credential account so the user can sign in with
  // email + password via authClient.signIn.email().
  await prisma.account.create({
    data: {
      userId: created.id,
      type: "credential",
      provider: "credential",
      providerAccountId: created.id,
      password: passwordHash,
    },
  });

  // Generate a magic sign-in link (verification token) so the invitee can
  // complete their account without setting a password. If the orgId is
  // provided, pass it along so the onboarding flow can place them correctly.
  const token = randomBytes(32).toString("hex");
  const tokenExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  await prisma.verificationToken.create({
    data: {
      identifier: email,
      token,
      userId: created.id,
      expires: tokenExpiry,
    },
  });
  const signupLink = `${base}/api/auth/verify?token=${token}`;

  // Resolve org name for the email.
  const org = orgId
    ? await prisma.organization.findUnique({
        where: { id: orgId },
        select: { name: true },
      })
    : null;

  // Send the team invitation email (best-effort — user is already created).
  if (emailEnabled && created.orgId) {
    const { subject, html } = invitationEmail(
      created.name ?? "there",
      org?.name ?? "the organisation",
      signupLink,
    );
    await sendEmail({ to: email, subject, html }).catch((e) =>
      console.error("[admin/users/create] invitation email failed", e),
    );
  }

  await recordInitialConsent(created.id);

  await writeAudit(admin.id, "user.create", created.id, {
    role: data.role,
    orgId,
  });

  return NextResponse.json({ ok: true, userId: created.id });
}
