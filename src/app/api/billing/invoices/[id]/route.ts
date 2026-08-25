import { NextResponse } from "next/server";
import { requireRole, ForbiddenError } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { buildInvoiceNumber } from "@/lib/invoices";

/** GET /api/billing/invoices/[id] — single invoice with plan + subscription */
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

  return NextResponse.json({
    invoice: {
      ...invoice,
      invoiceNumber: buildInvoiceNumber(invoice.id, invoice.createdAt),
    },
  });
}
