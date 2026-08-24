import { NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getOrgPlan } from "@/lib/billing";
import { getOrgPaymentHistory } from "@/lib/payments/payment-history";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireRole("ADMIN");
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
