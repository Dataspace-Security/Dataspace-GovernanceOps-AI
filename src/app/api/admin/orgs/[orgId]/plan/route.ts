import { NextResponse } from "next/server";
import { z } from "zod";
import { PlanKey } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminApi, isSuper } from "@/lib/admin";
import { activateSubscription } from "@/lib/billing";
import { writeAudit } from "@/lib/audit";

/**
 * Super-Admin manual plan grant. Sets any organisation's subscription plan
 * directly — a comp / sales-led / support override that bypasses billing
 * (no payment is taken). Picking "free" cancels any paid subscription so
 * the org falls back to the Free plan. Always audited.
 */
const schema = z.object({
  planKey: z.nativeEnum(PlanKey),
  billingCycle: z.enum(["monthly", "annual"]).optional(),
  // Optional comp expiry (ISO date). Omitted/empty = perpetual; a date in the
  // past is rejected so a grant can't be created already-lapsed.
  expiresAt: z.coerce.date().nullable().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ orgId: string }> },
) {
  const auth = await requireAdminApi("ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!isSuper(auth.user.role)) {
    return NextResponse.json(
      { error: "Only a Super Admin can set an organisation's plan" },
      { status: 403 },
    );
  }

  const { orgId } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { planKey } = parsed.data;
  const billingCycle = parsed.data.billingCycle ?? "annual";
  const expiresAt = parsed.data.expiresAt ?? null;
  if (expiresAt && expiresAt.getTime() <= Date.now()) {
    return NextResponse.json(
      { error: "Expiry must be in the future" },
      { status: 422 },
    );
  }

  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    select: { id: true, name: true },
  });
  if (!org) {
    return NextResponse.json(
      { error: "Organisation not found" },
      { status: 404 },
    );
  }

  // The plan key must be a real, seeded Plan row (FK target for Subscription).
  const plan = await prisma.plan.findUnique({ where: { key: planKey } });
  if (!plan) {
    return NextResponse.json({ error: "Unknown plan" }, { status: 422 });
  }

  if (planKey === "free") {
    // API-10 / DB-11: move to Free via activateSubscription so the
    // Cashfree mandate is cancelled and compExpiresAt is cleared.
    const sub = await prisma.subscription.findUnique({
      where: { orgId },
      select: { id: true, cashfreeSubscriptionId: true },
    });
    let mandateCancelled = false;
    if (sub?.cashfreeSubscriptionId) {
      try {
        const { manageCashfreeSubscription } = await import(
          "@/lib/payments/cashfree-subscription"
        );
        await manageCashfreeSubscription(sub.cashfreeSubscriptionId, "CANCEL");
        mandateCancelled = true;
      } catch {
        // Best-effort; the subscription still falls to Free below.
      }
    }
    await activateSubscription(orgId, "free", "monthly", "manual", {
      startImmediately: true,
      compExpiresAt: null,
    });
    await writeAudit(auth.user.id, "admin.org.plan.set", orgId, {
      planKey,
      orgName: org.name,
      canceled: 1,
      mandateCancelled,
    });
    return NextResponse.json({ ok: true, planKey, mandateCancelled });
  }

  // Pass compExpiresAt explicitly (incl. null) so re-granting without an expiry
  // clears any prior one. A manual comp grant is marked provider="manual" (no
  // Autopay mandate) so that period-end enforcement can tell it apart from a
  // paid mandate-based subscription (API-01 / DB-04 follow-up).
  await activateSubscription(orgId, plan.key, billingCycle, "manual", {
    compExpiresAt: expiresAt,
    startImmediately: true,
  });
  await writeAudit(auth.user.id, "admin.org.plan.set", orgId, {
    planKey,
    billingCycle,
    orgName: org.name,
    manual: true,
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
  });
  return NextResponse.json({
    ok: true,
    planKey,
    billingCycle,
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
  });
}
