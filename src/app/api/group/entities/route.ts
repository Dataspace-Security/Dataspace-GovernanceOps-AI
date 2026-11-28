import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requireGroupScope } from "@/lib/group/scope";
import { canAddEntity } from "@/lib/group/scope-rules";
import { getGroupPortfolio } from "@/lib/group/queries";
import { generateTempPassword } from "@/lib/group/franchise-admin";
import { recordInitialConsent } from "@/lib/consent";
import { writeAudit } from "@/lib/audit";
import { emailEnabled, sendEmail, invitationEmail } from "@/lib/mail";

/** List the brand's managed franchise sub-tenants + the group rollup. */
export async function GET() {
  const scope = await requireGroupScope();
  if (!scope.ok) {
    return NextResponse.json({ error: scope.error }, { status: scope.status });
  }
  const portfolio = await getGroupPortfolio(scope.userId);
  return NextResponse.json({
    entities: portfolio.rows,
    summary: portfolio.summary,
    cap: scope.cap,
    current: scope.managedOrgIds.length,
  });
}

const schema = z.object({
  name: z.string().min(1).max(200),
  billingEmail: z.string().email().max(200).optional(),
  // Optional: mint a first franchise ADMIN so they can self-serve the checklist.
  adminEmail: z.string().email().max(200).optional(),
  adminName: z.string().min(1).max(120).optional(),
});

/** Sentinel thrown inside the provisioning transaction when the cap is hit. */
class CapReachedError extends Error {
  constructor(public current: number) {
    super("Cap reached");
  }
}

/**
 * Provision a franchise sub-tenant: create the Organization, grant it an
 * entitled (brand-paid / group-billed) Subscription so it can run its own DPDP
 * program, and link it to the brand DPO via a ClientEngagement.
 *
 * All three writes + the cap re-check run inside ONE Serializable transaction:
 * - atomic — a partial failure rolls back, so we never leave an orphaned org
 *   without a subscription/engagement;
 * - race-safe — the cap is re-counted INSIDE the transaction, and Serializable
 *   isolation makes two concurrent provisions from the same DPO conflict rather
 *   than both slipping past a stale snapshot (TOCTOU).
 * Read-only oversight elsewhere; this is the one write path, contained + audited.
 */
export async function POST(req: Request) {
  const scope = await requireGroupScope();
  if (!scope.ok) {
    return NextResponse.json({ error: scope.error }, { status: scope.status });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }

  // Friendly early-out before opening a transaction (authoritative check is
  // re-done inside the tx below).
  if (!canAddEntity(scope.cap, scope.managedOrgIds.length)) {
    return NextResponse.json(
      {
        error: `You've reached your entity limit (${scope.managedOrgIds.length}/${scope.cap}). Contact sales to raise it.`,
      },
      { status: 409 },
    );
  }

  // Optional franchise-admin invite: validate + hash BEFORE the tx so the
  // expensive bcrypt isn't inside it. Email is global-unique — reject early.
  const adminEmail = parsed.data.adminEmail?.toLowerCase();
  const adminName =
    parsed.data.adminName?.trim() || adminEmail?.split("@")[0] || "";
  let adminPasswordHash: string | undefined;
  let tempPassword: string | undefined;
  if (adminEmail) {
    if (await prisma.user.findUnique({ where: { email: adminEmail } })) {
      return NextResponse.json(
        { error: "A user with this email already exists" },
        { status: 409 },
      );
    }
    tempPassword = generateTempPassword();
    adminPasswordHash = await bcrypt.hash(tempPassword, 12);
  }

  const end = new Date();
  end.setFullYear(end.getFullYear() + 1);

  try {
    const { entityOrgId, adminUserId } = await prisma.$transaction(
      async (tx) => {
        // Re-count active engagements INSIDE the tx to close the TOCTOU window.
        const current = await tx.clientEngagement.count({
          where: { consultantUserId: scope.userId, status: "active" },
        });
        if (!canAddEntity(scope.cap, current)) {
          throw new CapReachedError(current);
        }
        const org = await tx.organization.create({
          data: {
            name: parsed.data.name,
            ...(parsed.data.billingEmail
              ? { billingEmail: parsed.data.billingEmail }
              : {}),
          },
        });
        // Group billing (confirmed decision): the brand pays, so the sub-tenant
        // is provisioned with a real entitled plan rather than left on Free.
        await tx.subscription.create({
          data: {
            orgId: org.id,
            planKey: "professional",
            billingCycle: "annual",
            status: "active",
            currentPeriodEnd: end,
          },
        });
        // upsert (not create) on the unique (consultant, client) pair so a
        // previously-ended engagement re-activates cleanly instead of hitting a
        // P2002 — defensive even though POST always mints a fresh org today.
        await tx.clientEngagement.upsert({
          where: {
            consultantUserId_clientOrgId: {
              consultantUserId: scope.userId,
              clientOrgId: org.id,
            },
          },
          create: {
            consultantUserId: scope.userId,
            clientOrgId: org.id,
            status: "active",
          },
          update: { status: "active" },
        });
        // Optional: mint the franchise's first ADMIN so they can log in and
        // self-serve the (global) DPDP checklist their plan unlocks.
        // VER-02: also create the Better Auth credential account so sign-in works.
        let adminUserId: string | undefined;
        if (adminEmail && adminPasswordHash) {
          const u = await tx.user.create({
            data: {
              name: adminName,
              email: adminEmail,
              passwordHash: adminPasswordHash,
              role: "ADMIN",
              orgId: org.id,
              consentAt: new Date(),
              emailVerified: true,
            },
          });
          await tx.account.create({
            data: {
              userId: u.id,
              type: "credential",
              provider: "credential",
              providerId: "credential",
              providerAccountId: u.id,
              accountId: u.id,
              password: adminPasswordHash,
            },
          });
          adminUserId = u.id;
        }
        return { entityOrgId: org.id, adminUserId };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (adminUserId) await recordInitialConsent(adminUserId);

    // Send a team invitation email to the new admin (best-effort).
    if (emailEnabled && adminUserId && adminEmail) {
      const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
      const token = randomBytes(32).toString("hex");
      await prisma.verificationToken.create({
        data: {
          identifier: adminEmail,
          token,
          userId: adminUserId,
          expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });
      const signupLink = `${base}/api/auth/verify?token=${token}`;
      const { subject, html } = invitationEmail(
        adminName,
        parsed.data.name,
        signupLink,
      );
      await sendEmail({ to: adminEmail, subject, html }).catch((e) =>
        console.error("[group/entities] invitation email failed", e),
      );
    }

    await writeAudit(scope.userId, "group.entity.add", entityOrgId, {
      name: parsed.data.name,
      brandOrgId: scope.brandOrgId,
      billing: "group",
      adminInvited: adminEmail ?? null,
    });

    return NextResponse.json({
      entityOrgId,
      admin:
        adminEmail && tempPassword ? { email: adminEmail, tempPassword } : null,
    });
  } catch (e) {
    if (e instanceof CapReachedError) {
      return NextResponse.json(
        {
          error: `You've reached your entity limit (${e.current}/${scope.cap}). Contact sales to raise it.`,
        },
        { status: 409 },
      );
    }
    // Serialization conflict (P2034) from a concurrent provision, or any other
    // transactional failure — nothing was committed; ask the caller to retry.
    return NextResponse.json(
      { error: "Could not provision the entity. Please try again." },
      { status: 409 },
    );
  }
}
