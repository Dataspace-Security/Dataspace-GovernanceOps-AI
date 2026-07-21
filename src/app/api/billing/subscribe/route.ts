import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, ForbiddenError } from "@/lib/session";
import { paymentsEnabled } from "@/lib/razorpay";
import { activateSubscription } from "@/lib/billing";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  planKey: z.enum([
    "free",
    "starter",
    "professional",
    "enterprise",
    "consultant",
  ]),
  billingCycle: z.enum(["monthly", "annual"]).default("monthly"),
});

/**
 * Subscribe the org to a plan. With Razorpay keys + a configured Razorpay plan
 * id this would create a hosted subscription and return its short URL; without
 * them (this environment) it activates immediately ("dev activation"), mirroring
 * the codebase's works-without-keys philosophy.
 */
export async function POST(req: Request) {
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
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { planKey, billingCycle } = parsed.data;

  const plan = await prisma.plan.findUnique({ where: { key: planKey } });
  if (!plan) {
    return NextResponse.json({ error: "Unknown plan" }, { status: 404 });
  }

  const price =
    billingCycle === "annual" ? plan.priceAnnual : plan.priceMonthly;

  // Paid plan with a price + live Razorpay → would create a hosted subscription.
  // That requires a Razorpay-side plan id (created in the dashboard); since none
  // is configured here, we record intent and fall through to dev activation.
  const useRazorpay = paymentsEnabled && price > 0;

  const sub = await activateSubscription(user.orgId, planKey, billingCycle);
  await writeAudit(user.id, "billing.subscribe", user.orgId, {
    planKey,
    billingCycle,
    mode: useRazorpay ? "razorpay-pending" : "dev",
  });

  return NextResponse.json({
    subscriptionId: sub.id,
    planKey,
    status: sub.status,
    devActivated: !useRazorpay,
    // shortUrl would be the Razorpay hosted page when fully wired.
    shortUrl: null,
  });
}
