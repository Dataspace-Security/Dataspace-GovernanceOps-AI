import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/session";
import { getProvider } from "@/lib/payments";
import { grantFrameworkEntitlement } from "@/lib/entitlements";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { writeAudit } from "@/lib/audit";

import { prisma } from "@/lib/prisma";
import { resolveOrgBillingPhone } from "@/lib/billing";

const schema = z.object({
  frameworkKey: z.string().min(1),
  mode: z.enum(["buy", "trial"]).default("trial"),
  customerPhone: z.string().max(20).optional(),
});

function findProduct(key: string) {
  return FRAMEWORK_PRODUCTS.find((p) => p.key === key) ?? null;
}

/**
 * POST /api/frameworks/checkout
 *
 * 1. Cashfree is enabled and price > 0 → create an order via Cashfree adapter.
 * 2. Dev path or trial → grant entitlement immediately.
 */
export async function POST(req: Request) {
  const user = await requireRole("ADMIN");
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { frameworkKey, mode, customerPhone } = parsed.data;

  const product = findProduct(frameworkKey);
  if (!product) {
    return NextResponse.json({ error: "Unknown framework" }, { status: 404 });
  }

  // Plan-granted frameworks (e.g. DPDP) are always available without purchase.
  if (product.planGranted) {
    await grantFrameworkEntitlement(
      user.orgId,
      frameworkKey,
      "plan",
      null,
      "active",
    );
    return NextResponse.json({ frameworkKey, devActivated: true });
  }

  const isTrial = mode === "trial";
  const price = isTrial ? 0 : product.priceInr * 100;

  // Use Cashfree for paid framework purchases.
  const adapter = await getProvider("cashfree");

  if (price > 0) {
    const org = await prisma.organization.findUnique({
      where: { id: user.orgId },
      select: { billingEmail: true, name: true },
    });
    const userRow = await prisma.user.findUnique({
      where: { id: user.id },
      select: { name: true, email: true },
    });

    const phone = await resolveOrgBillingPhone(user.orgId, customerPhone);
    if (!phone) {
      return NextResponse.json(
        { error: "Please enter your phone number to continue with payment." },
        { status: 422 },
      );
    }

    // Cashfree order_id must be unique per request (max 50 chars).
    // Format: fwk_<key>_<mode>_<orgIdShort>_<unix_seconds>
    const uniqueId = Date.now().toString(36).slice(-4);
    const orgShort = user.orgId.slice(-8);
    const receipt = `fwk_${frameworkKey}_${mode}_${orgShort}_${uniqueId}`;
    let order;
    try {
      order = await adapter.createOrder({
        amount: price,
        receipt,
        notes: {
          orgId: user.orgId,
          frameworkKey,
          mode,
        },
        customer: {
          id: user.orgId,
          name: userRow?.name ?? org?.name ?? "Customer",
          email: org?.billingEmail ?? userRow?.email ?? "",
          phone,
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Payment order creation failed";
      return NextResponse.json({ error: message }, { status: 502 });
    }

    await writeAudit(
      user.id,
      "framework.order_created",
      `${user.orgId}:${frameworkKey}`,
      {
        frameworkKey,
        mode,
        orderId: order.orderId,
      },
    );
    return NextResponse.json({
      orderId: order.orderId,
      amount: order.amount,
      currency: order.currency,
      frameworkKey,
      mode,
      devActivated: false,
    });
  }

  // Dev path or trial — grant entitlement immediately.
  const expiresAt = new Date(Date.now() + (isTrial ? 14 : 365) * 86_400_000);
  const source = isTrial ? "trial" : "purchase";
  const status = isTrial ? "trialing" : "active";
  await grantFrameworkEntitlement(
    user.orgId,
    frameworkKey,
    source,
    expiresAt,
    status,
  );
  await writeAudit(
    user.id,
    "framework.dev_activated",
    `${user.orgId}:${frameworkKey}`,
    {
      frameworkKey,
      mode: source,
    },
  );
  return NextResponse.json({ frameworkKey, mode: source, devActivated: true });
}
