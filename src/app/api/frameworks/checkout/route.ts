import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/session";
import { paymentsEnabled } from "@/lib/razorpay";
import { createOrder } from "@/lib/razorpay";
import { grantFrameworkEntitlement } from "@/lib/entitlements";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  frameworkKey: z.string().min(1),
  mode: z.enum(["buy", "trial"]).default("trial"),
});

function findProduct(key: string) {
  return FRAMEWORK_PRODUCTS.find((p) => p.key === key) ?? null;
}

/**
 * POST /api/frameworks/checkout
 *
 * 1. Payments enabled + price > 0 → create Razorpay order, return order id.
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
  const { frameworkKey, mode } = parsed.data;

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
  const price = isTrial ? 0 : product.priceInr * 100; // Razorpay expects paise

  if (paymentsEnabled && price > 0) {
    const receipt = `fwk_${frameworkKey}_${mode}_${Date.now()}_${user.orgId}`;
    const order = await createOrder({
      amount: price,
      receipt,
      notes: {
        orgId: user.orgId,
        frameworkKey,
        mode,
      },
    });
    await writeAudit(
      user.id,
      "framework.order_created",
      `${user.orgId}:${frameworkKey}`,
      {
        frameworkKey,
        mode,
        orderId: order.id,
      },
    );
    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      key: order.keyId,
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
