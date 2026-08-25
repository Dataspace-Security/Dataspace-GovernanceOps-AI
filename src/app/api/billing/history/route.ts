import { NextResponse } from "next/server";
import { requireRole, ForbiddenError } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getOrgPlan } from "@/lib/billing";
import { getOrgPaymentHistory } from "@/lib/payments/payment-history";

export const dynamic = "force-dynamic";

export async function GET() {
  let user;
  try {
    user = await requireRole("ADMIN");
  } catch (e) {
    if (e instanceof ForbiddenError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw e;
  }
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }

  const [plan, payments, subscription, planRows] = await Promise.all([
    getOrgPlan(user.orgId),
    getOrgPaymentHistory(user.orgId),
    prisma.subscription.findUnique({
      where: { orgId: user.orgId },
      include: { plan: true },
    }),
    prisma.plan.findMany({ select: { key: true, name: true } }),
  ]);

  const planNames = Object.fromEntries(planRows.map((p) => [p.key, p.name]));

  const formatted = payments.map((p) => ({
    ...p,
    planName:
      (p.planKey && planNames[p.planKey]) ||
      subscription?.plan?.name ||
      p.planKey,
  }));

  return NextResponse.json({
    current: plan,
    payments: formatted,
  });
}
