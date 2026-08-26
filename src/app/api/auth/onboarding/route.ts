import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { validateOrgName } from "@/lib/validation";
import { recordInitialConsent } from "@/lib/consent";

export async function POST(req: Request) {
  // Authenticate — the session cookie is set by the Google OAuth callback.
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Only users without an orgId (Google OAuth signups) need onboarding.
  if (session.user.orgId) {
    return NextResponse.json(
      { error: "Onboarding already completed" },
      { status: 409 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { orgName, name } = body as { orgName?: string; name?: string };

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

  // Create org + Free subscription + link user in one transaction.
  const result = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: { name: orgName.trim(), billingEmail: session.user.email! },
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

    const user = await tx.user.update({
      where: { id: session.user.id },
      data: {
        orgId: org.id,
        role: "ADMIN",
        ...(name && name.trim() ? { name: name.trim() } : {}),
      },
      select: { id: true, name: true, email: true, role: true, orgId: true },
    });

    return { org, user };
  });

  // Record initial DPDP consent (best-effort).
  const consentResult = await recordInitialConsent(result.user.id);
  if (!consentResult.ok) {
    console.error("[ONBOARDING] Consent recording failed", {
      userId: result.user.id,
      reason: consentResult.reason,
    });
  }

  return NextResponse.json({ ok: true, orgId: result.org.id });
}
