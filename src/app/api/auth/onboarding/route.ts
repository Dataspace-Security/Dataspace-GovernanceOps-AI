import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { validateOrgName } from "@/lib/validation";
import { recordInitialConsent } from "@/lib/consent";
import { normalizeCustomerPhone } from "@/lib/payments/customer-phone";

export async function POST(req: Request) {
  // Authenticate — the session cookie is set by the Google OAuth callback.
  const user = await getCurrentUser();
  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { orgName, name, phone } = body as {
    orgName?: string;
    name?: string;
    phone?: string;
  };

  if (!orgName || typeof orgName !== "string" || !orgName.trim()) {
    return NextResponse.json(
      { error: "Organisation name is required" },
      { status: 422 },
    );
  }

  // Validate org name (reserved words, blocked language).
  const orgError = validateOrgName(orgName);
  if (orgError) {
    return NextResponse.json({ error: orgError }, { status: 422 });
  }
  const billingPhone = normalizeCustomerPhone(phone);
  if (!billingPhone) {
    return NextResponse.json(
      { error: "A valid mobile number is required" },
      { status: 422 },
    );
  }

  // The modal can race with session refresh after a database reset. Treat an
  // existing admin organization as an idempotent profile completion instead
  // of returning a misleading conflict.
  const currentUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { orgId: true, role: true },
  });
  const existingOrgId = user.orgId ?? currentUser?.orgId;
  if (existingOrgId) {
    if (currentUser?.role !== "ADMIN" && currentUser?.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Only an admin can complete onboarding" },
        { status: 403 },
      );
    }

    await prisma.organization.update({
      where: { id: existingOrgId },
      data: { name: orgName.trim(), billingPhone },
    });
    if (name?.trim()) {
      await prisma.user.update({
        where: { id: user.id },
        data: { name: name.trim() },
      });
    }
    return NextResponse.json({ ok: true, orgId: existingOrgId, updated: true });
  }

  // Create org + Free subscription + link user in one transaction.
  const orgResult = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        name: orgName.trim(),
        billingEmail: user.email!,
        billingPhone,
      },
    });

    const freePlan = await tx.plan.findUnique({ where: { key: "free" } });
    await tx.subscription.create({
      data: {
        orgId: org.id,
        planKey: "free",
        status: "active",
        billingCycle: "monthly",
        seatsUsed: freePlan?.seatLimit ?? 2,
      },
    });

    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: {
        orgId: org.id,
        role: "ADMIN",
        ...(name && name.trim() ? { name: name.trim() } : {}),
      },
      select: { id: true, name: true, email: true, role: true, orgId: true },
    });

    return { org, user: updatedUser };
  });

  // Record initial DPDP consent (best-effort).
  const consentResult = await recordInitialConsent(orgResult.user.id);
  if (!consentResult.ok) {
    console.error("[ONBOARDING] Consent recording failed", {
      userId: orgResult.user.id,
      reason: consentResult.reason,
    });
  }

  return NextResponse.json({ ok: true, orgId: orgResult.org.id });
}
