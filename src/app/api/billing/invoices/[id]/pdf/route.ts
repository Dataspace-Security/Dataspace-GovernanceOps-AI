import { NextResponse } from "next/server";
import { requireRole, ForbiddenError } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { generateInvoicePDF, buildInvoiceNumber } from "@/lib/invoices";

export const dynamic = "force-dynamic";

/** GET /api/billing/invoices/[id]/pdf — download invoice as PDF */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { id } = await params;

  const invoice = await prisma.invoice.findFirst({
    where: { id, orgId: user.orgId },
    include: {
      subscription: { include: { plan: true } },
    },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const org = await prisma.organization.findUnique({
    where: { id: user.orgId },
    select: { id: true, name: true, billingEmail: true },
  });
  if (!org) {
    return NextResponse.json(
      { error: "Organisation not found" },
      { status: 404 },
    );
  }

  const invoiceNumber = buildInvoiceNumber(invoice.id, invoice.createdAt);
  const planName = invoice.subscription?.plan?.name ?? invoice.planKey;

  const pdfBytes = await generateInvoicePDF({
    invoice: {
      id: invoice.id,
      invoiceNumber,
      status: invoice.status,
      amountPaise: invoice.amountPaise,
      currency: invoice.currency,
      periodStart: invoice.periodStart,
      periodEnd: invoice.periodEnd,
      paidAt: invoice.paidAt,
      createdAt: invoice.createdAt,
    },
    plan: {
      name: planName,
      key: invoice.planKey,
    },
    org: {
      id: org.id,
      name: org.name,
      billingEmail: org.billingEmail,
    },
    subscription: {
      id: invoice.subscriptionId ?? "",
      billingCycle: invoice.billingCycle,
      currentPeriodEnd: invoice.periodEnd,
    },
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="invoice-${invoiceNumber}.pdf"`,
      "Content-Length": String(pdfBytes.length),
    },
  });
}
