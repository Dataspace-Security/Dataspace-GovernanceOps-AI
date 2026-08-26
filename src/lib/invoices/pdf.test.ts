import { describe, it, expect } from "vitest";
import { generateInvoicePDF, formatPaise, type InvoicePDFInput } from "./pdf";
import { buildInvoiceNumber, getInvoiceFilePath } from "./index";

describe("invoice module", () => {
  const baseInput: InvoicePDFInput = {
    invoice: {
      id: "cm9abc12345xyz",
      invoiceNumber: "INV-2026-00001",
      status: "paid",
      amountPaise: 50000,
      currency: "INR",
      periodStart: new Date("2026-07-01"),
      periodEnd: new Date("2026-07-31"),
      paidAt: new Date("2026-07-31"),
      createdAt: new Date("2026-07-31"),
    },
    plan: { name: "Pro", key: "pro" },
    org: {
      id: "org_acme",
      name: "Acme Corp",
      billingEmail: "billing@acme.com",
    },
    subscription: {
      id: "sub_123",
      billingCycle: "monthly",
      currentPeriodEnd: new Date("2026-08-31"),
    },
  };

  it("formats INR with Rs. (WinAnsi-safe, not ₹)", () => {
    expect(formatPaise(1000, "INR")).toBe("Rs. 10.00");
    expect(formatPaise(499900, "INR")).toBe("Rs. 4,999.00");
    expect(formatPaise(0, "INR")).toBe("Rs. 0.00");
  });

  it("generates a PDF with a valid magic header", async () => {
    const bytes = await generateInvoicePDF(baseInput);
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    expect(header).toBe("%PDF-");
  });

  it("handles each invoice status without throwing", async () => {
    for (const status of ["draft", "issued", "paid", "void"]) {
      const out = await generateInvoicePDF({
        ...baseInput,
        invoice: { ...baseInput.invoice, status },
      });
      const header = new TextDecoder().decode(out.slice(0, 5));
      expect(header).toBe("%PDF-");
    }
  });

  it("handles null billingEmail and null paidAt", async () => {
    const out = await generateInvoicePDF({
      ...baseInput,
      invoice: {
        ...baseInput.invoice,
        status: "draft",
        paidAt: null,
      },
      org: { name: "Beta LLC", billingEmail: null },
    });
    const header = new TextDecoder().decode(out.slice(0, 5));
    expect(header).toBe("%PDF-");
  });

  it("handles long invoice numbers without throwing", async () => {
    const out = await generateInvoicePDF({
      ...baseInput,
      invoice: {
        ...baseInput.invoice,
        invoiceNumber: "INV-2026-00633",
      },
    });
    expect(new TextDecoder().decode(out.slice(0, 5))).toBe("%PDF-");
  });

  it("buildInvoiceNumber produces a human-friendly number", () => {
    const num = buildInvoiceNumber("cm9abc12345def");
    expect(num).toMatch(/^INV-\d{4}-\d+$/);
    expect(num).toContain(String(new Date().getFullYear()));
  });

  it("buildInvoiceNumber falls back to 0 for non-hex ids", () => {
    expect(buildInvoiceNumber("zzzzz")).toMatch(/^INV-\d{4}-00000$/);
  });

  it("getInvoiceFilePath returns the expected layout", () => {
    expect(getInvoiceFilePath("org_123", "inv_456")).toBe(
      "invoices/org_123/inv_456.pdf",
    );
  });
});
