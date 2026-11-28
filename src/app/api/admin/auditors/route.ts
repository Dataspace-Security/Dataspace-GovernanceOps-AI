import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin";
import { generateTempPassword } from "@/lib/group/franchise-admin";
import { AUDITABLE_FRAMEWORK_KEYS } from "@/lib/auditor/frameworks";
import { writeAudit } from "@/lib/audit";
import { emailEnabled, sendEmail, invitationEmail } from "@/lib/mail";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: z.string().trim().max(120).optional(),
  frameworks: z
    .array(z.enum(AUDITABLE_FRAMEWORK_KEYS as [string, ...string[]]))
    .min(1),
});

/**
 * Invite (or re-scope) an external auditor for the admin's own org. Creates a
 * read-only EXTERNAL_AUDITOR user with a one-time temp password (no email
 * service wired — the admin passes it on out-of-band) and sets their
 * per-framework AuditorScope rows to exactly the chosen frameworks. Org Admin+.
 */
export async function POST(req: Request) {
  const auth = await requireAdminApi("ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const user = auth.user;
  const orgId = user.orgId;
  if (!orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const { email, name, frameworks } = parsed.data;
  const uniqueFrameworks = [...new Set(frameworks)];

  // API-11: enforce seat limit before creating the auditor user.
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

  let tempPassword: string | null = null;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (
    existing &&
    (existing.orgId !== orgId || existing.role !== "EXTERNAL_AUDITOR")
  ) {
    return NextResponse.json(
      { error: "That email is already in use by another account." },
      { status: 409 },
    );
  }

  let tempPassword: string | null = null;
  const auditorId = await prisma.$transaction(async (tx) => {
    let userId: string;
    if (existing) {
      userId = existing.id;
      if (name && !existing.name) {
        await tx.user.update({ where: { id: userId }, data: { name } });
      }
    } else {
      tempPassword = generateTempPassword();
      const created = await tx.user.create({
        data: {
          email,
          name: name || null,
          role: "EXTERNAL_AUDITOR",
          orgId,
          passwordHash: await bcrypt.hash(tempPassword, 12),
          emailVerified: true, // credentials sign-in needs a verified email
        },
      });
      // VER-02: create the credential account so Better Auth can authenticate
      // the auditor with email + password.
      await tx.account.create({
        data: {
          userId: created.id,
          type: "credential",
          provider: "credential",
          providerId: "credential",
          providerAccountId: created.id,
          accountId: created.id,
          password: await bcrypt.hash(tempPassword, 12),
        },
      });
      userId = created.id;
    }
    // Set scopes to exactly the chosen frameworks.
    await tx.auditorScope.deleteMany({
      where: { userId, framework: { notIn: uniqueFrameworks } },
    });
    await tx.auditorScope.createMany({
      data: uniqueFrameworks.map((framework) => ({
        userId,
        orgId,
        framework,
      })),
      skipDuplicates: true,
    });
    return userId;
  });

  await writeAudit(user.id, "auditor.invite", auditorId, {
    orgId,
    frameworks: uniqueFrameworks,
    created: !existing,
  });

  // Send an invitation email to the auditor with their temp password (if new).
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const loginUrl = `${base}/login`;
  if (emailEnabled) {
    const { subject, html } = invitationEmail(
      name ?? email.split("@")[0],
      "your auditor workspace",
      loginUrl,
    );
    await sendEmail({ to: email, subject, html }).catch((e) =>
      console.error("[admin/auditors] invitation email failed", e),
    );
  }

  return NextResponse.json(
    {
      ok: true,
      auditor: {
        id: auditorId,
        email,
        tempPassword, // null when re-scoping an existing auditor
        frameworks: uniqueFrameworks,
      },
      loginUrl: `${base}/login`,
    },
    { status: 201 },
  );
}
