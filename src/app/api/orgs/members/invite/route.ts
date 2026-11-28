import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { safeHandler } from "@/lib/api-guard";
import { writeAudit } from "@/lib/audit";
import { guardWrite } from "@/lib/api-guard";
import { canInviteToRole } from "@/lib/rbac";
import { roleRank } from "@/lib/utils";
import { sendEmail, invitationEmail } from "@/lib/mail";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import type { Role } from "@prisma/client";
import { validatePassword } from "@/lib/password-policy";

const inviteSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  role: z
    .enum(["MEMBER", "STORE_MANAGER", "ADMIN", "CONSULTANT", "SUPER_ADMIN"])
    .default("MEMBER"),
});

/**
 * POST /api/orgs/members/invite
 * Admin-only: invite a new member to the org.
 * Body: { email, name, role? }
 *
 * RBAC:
 * - ADMIN can invite MEMBER, STORE_MANAGER, or ADMIN
 * - Only SUPER_ADMIN can invite another SUPER_ADMIN
 * - Inviting ADMIN is restricted to existing ADMINs
 */
export async function POST(req: Request) {
  const user = await requireRole("ADMIN");
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }

  // Body-size + rate-limit guard
  const writeGuard = guardWrite(req, "orgs:members:invite", user.id, 20);
  if (writeGuard) return writeGuard;

  // Check seat limit from subscription (API-11)
  const sub = await prisma.subscription.findUnique({
    where: { orgId: user.orgId },
  });
  if (sub) {
    const plan = await prisma.plan.findUnique({
      where: { key: sub.planKey },
      select: { seatLimit: true },
    });
    const memberCount = await prisma.user.count({
      where: { orgId: user.orgId, role: { not: "SUPER_ADMIN" } },
    });
    const seatLimit = plan?.seatLimit ?? 1;
    if (memberCount >= seatLimit) {
      return NextResponse.json(
        {
          error: `Seat limit reached (${seatLimit}). Upgrade your plan to add more members.`,
          seatLimit,
          seatsUsed: memberCount,
        },
        { status: 403 },
      );
    }
  }

  const parsed = inviteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const data = parsed.data;
  const email = data.email.toLowerCase().trim();
  const targetRole: Role = data.role;

  // RBAC: enforce role hierarchy for invites using shared helper
  if (!canInviteToRole(user.role, targetRole)) {
    return NextResponse.json(
      { error: `Insufficient permissions to invite a ${targetRole}` },
      { status: 403 },
    );
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.orgId === user.orgId) {
      return NextResponse.json(
        { error: "User is already a member of this organisation" },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Email is already registered with another organisation" },
      { status: 409 },
    );
  }

  // Generate a policy-compliant temporary password (user sets their own on
  // first login via the magic link). 8+ chars with upper, lower, digit, special.
  const tempPassword =
    randomBytes(16).toString("hex") +
    "A1!" +
    randomBytes(4).toString("hex");
  if (!validatePassword(tempPassword).ok) {
    return NextResponse.json(
      { error: "Internal error generating password" },
      { status: 500 },
    );
  }
  const passwordHash = await bcrypt.hash(tempPassword, 12);

  const created = await prisma.user.create({
    data: {
      name: data.name,
      email,
      passwordHash,
      role: targetRole,
      orgId: user.orgId,
      emailVerified: true, // auto-verify since they were invited
    },
    select: { id: true, email: true, name: true, role: true, orgId: true },
  });

  // Generate magic sign-in link
  const token = randomBytes(32).toString("hex");
  await prisma.verificationToken.create({
    data: {
      identifier: email,
      token,
      userId: created.id,
      expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  // Land the invitee in the unified /login flow, which detects the invited
  // account and walks them through password + consent + email code. The
  // `token` (this 256-bit link secret) is required with the code on the
  // invite endpoints (AUTHZ-02), so it must travel to the client.
  const signupLink = `${base}/login?email=${encodeURIComponent(
    email,
  )}&token=${token}`;

  // Send invitation email
  // sendEmail logs the message to the console when no provider is configured,
  // so the invitation link is visible in local development too.
  const org = await prisma.organization.findUnique({
    where: { id: user.orgId },
    select: { name: true },
  });
  const { subject, html } = invitationEmail(
    created.name ?? "there",
    org?.name ?? "the organisation",
    signupLink,
    user.name ?? "An admin",
  );
  await sendEmail({ to: email, subject, html }).catch((e) =>
    console.error("[orgs/members/invite] invitation email failed", e),
  );

  await writeAudit(user.id, "org.member_invited", created.id, {
    invitedEmail: email,
    invitedRole: targetRole,
    orgId: user.orgId,
  });

  return NextResponse.json({
    ok: true,
    userId: created.id,
    message: "Invitation sent",
  });
}

/**
 * GET /api/orgs/members/invite
 * List all org members (same as GET /api/orgs/members).
 * Provided for RESTful completeness under the /invite sub-route.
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
    },
    orderBy: { createdAt: "asc" },
  });

  // Non-admins should not see SUPER_ADMIN entries
  const isAdmin = ["ADMIN", "SUPER_ADMIN"].includes(user.role);
  const filtered = isAdmin
    ? members
    : members.filter((m) => m.role !== "SUPER_ADMIN");

  return NextResponse.json({ members: filtered });
import { hasPlanFeature } from "@/lib/billing";
}
