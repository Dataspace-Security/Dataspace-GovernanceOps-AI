import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { validateOrgName } from "@/lib/validation";
import { recordInitialConsent } from "@/lib/consent";
import { normalizeCustomerPhone } from "@/lib/payments/customer-phone";
import { writeAudit } from "@/lib/audit";
import { AUTH_AUDIT, requestMeta } from "@/lib/auth-events";

/**
 * First-login onboarding for accounts created without an organisation
 * (Google / Microsoft sign-in). DPDP requires that consent is an explicit,
 * recorded act, so the privacy notice and terms must be accepted here — the
 * OAuth provider's consent screen does not count.
 */
const schema = z.object({
  orgName: z.string().trim().min(1, "Organisation name is required").max(200),
  name: z.string().trim().max(120).optional(),
  phone: z.string().trim().min(7, "A valid mobile number is required").max(20),
  consent: z.literal(true, {
    message: "You must accept the privacy notice to continue",
  }),
  termsAccepted: z.literal(true, {
    message: "You must accept the terms of service to continue",
  }),
});

const DEFAULT_SEATS = 2;

export async function POST(req: Request) {
  // Authenticate — the session cookie is set by the OAuth callback.
  const user = await getCurrentUser();
  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const { orgName, name, phone } = parsed.data;

  const orgError = validateOrgName(orgName);
  if (orgError) {
    return NextResponse.json(
      { error: orgError, issues: { fieldErrors: { orgName: [orgError] } } },
      { status: 422 },
    );
  }
  const billingPhone = normalizeCustomerPhone(phone);
  if (!billingPhone) {
    const msg = "A valid 10-digit mobile number is required";
    return NextResponse.json(
      { error: msg, issues: { fieldErrors: { phone: [msg] } } },
      { status: 422 },
    );
  }

  try {
    const now = new Date();
    const consentStamp = { consentAt: now, termsAcceptedAt: now };

    // The modal can race with session refresh after a database reset. Treat an
    // existing admin organisation as an idempotent profile completion instead
    // of returning a misleading conflict.
    const currentUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { orgId: true, role: true, consentAt: true },
    });
    const existingOrgId = user.orgId ?? currentUser?.orgId;
    if (existingOrgId) {
      if (
        currentUser?.role !== "ADMIN" &&
        currentUser?.role !== "SUPER_ADMIN"
      ) {
        return NextResponse.json(
          { error: "Only an admin can complete onboarding" },
          { status: 403 },
        );
      }
      await prisma.$transaction([
        prisma.organization.update({
          where: { id: existingOrgId },
          data: { name: orgName, billingPhone },
        }),
        prisma.user.update({
          where: { id: user.id },
          data: {
            ...(name ? { name } : {}),
            ...(currentUser?.consentAt ? {} : consentStamp),
          },
        }),
      ]);
      return NextResponse.json({
        ok: true,
        orgId: existingOrgId,
        updated: true,
      });
    }

    // Create org + Free subscription + link user in one transaction.
    const orgResult = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: { name: orgName, billingEmail: user.email!, billingPhone },
      });
      const freePlan = await tx.plan.findUnique({ where: { key: "free" } });
      await tx.subscription.create({
        data: {
          orgId: org.id,
          planKey: "free",
          status: "active",
          billingCycle: "monthly",
          seatsUsed: freePlan?.seatLimit ?? DEFAULT_SEATS,
        },
      });
      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: {
          orgId: org.id,
          role: "ADMIN",
          ...(name ? { name } : {}),
          ...consentStamp,
        },
        select: { id: true, role: true },
      });
      return { org, user: updatedUser };
    });

    const consentResult = await recordInitialConsent(orgResult.user.id);
    if (!consentResult.ok) {
      console.error("[ONBOARDING] Consent recording failed", {
        userId: orgResult.user.id,
        reason: consentResult.reason,
      });
    }
    await writeAudit(user.id, AUTH_AUDIT.onboarding, orgResult.org.id, {
      ...requestMeta(req.headers),
      role: orgResult.user.role,
    });

    return NextResponse.json({ ok: true, orgId: orgResult.org.id });
  } catch (err) {
    console.error("[ONBOARDING] Unhandled error", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
