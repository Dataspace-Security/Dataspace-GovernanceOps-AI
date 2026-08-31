import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  parseFromAddress,
  sendEmail,
  auditPackEmail,
  dprOtpEmail,
  verificationEmail,
  invitationEmail,
  paymentReceiptEmail,
  welcomeEmail,
  passwordResetEmail,
} from "./mail";

describe("ZeptoMail & Mail Helper Service", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("parses name and address from various EMAIL_FROM formats correctly", () => {
    expect(
      parseFromAddress(
        "Dataspace GovernanceOps AI <noreply@dataspacesecurity.com>",
      ),
    ).toEqual({
      name: "Dataspace GovernanceOps AI",
      address: "noreply@dataspacesecurity.com",
    });

    expect(parseFromAddress("noreply@dataspacesecurity.com")).toEqual({
      name: "Dataspace GovernanceOps AI",
      address: "noreply@dataspacesecurity.com",
    });

    expect(
      parseFromAddress(
        '"Dataspace Security Team" <admin@dataspacesecurity.com>',
      ),
    ).toEqual({
      name: "Dataspace Security Team",
      address: "admin@dataspacesecurity.com",
    });
  });

  it("logs to console in development fallback mode when ZEPTOMAIL_API_KEY is unset", async () => {
    delete process.env.ZEPTOMAIL_API_KEY;
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});

    const res = await sendEmail({
      to: "test@example.com",
      subject: "Test Subject",
      html: "<p>Test Content</p>",
    });

    expect(res).toEqual({ dev: true });
    expect(spy).toHaveBeenCalled();
  });

  it("makes a valid ZeptoMail API POST request when ZEPTOMAIL_API_KEY is present", async () => {
    process.env.ZEPTOMAIL_API_KEY = "Zoho-enczapikey test_key_12345";
    process.env.EMAIL_FROM =
      "Dataspace Security <noreply@dataspacesecurity.com>";

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [{ message: "Email sent" }] }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const res = await sendEmail({
      to: "user@domain.com",
      subject: "Test Subject",
      html: "<p>Hello</p>",
      attachments: [
        { filename: "report.pdf", content: Buffer.from("PDF_DATA") },
      ],
    });

    expect(res).toEqual({});
    expect(mockFetch).toHaveBeenCalledOnce();

    const [url, opts] = mockFetch.mock.calls[0];
    expect(url).toContain("zeptomail");
    expect(opts.headers["Authorization"]).toBe(
      "Zoho-enczapikey test_key_12345",
    );

    const payload = JSON.parse(opts.body);
    expect(payload.from).toEqual({
      address: "noreply@dataspacesecurity.com",
      name: "Dataspace Security",
    });
    expect(payload.to).toEqual([
      { email_address: { address: "user@domain.com" } },
    ]);
    expect(payload.subject).toBe("Test Subject");
    expect(payload.attachments).toHaveLength(1);
    expect(payload.attachments[0].name).toBe("report.pdf");
  });

  it("generates correct email templates for all application workflows", () => {
    const audit = auditPackEmail("Acme Corp", "90% readiness score");
    expect(audit.subject).toContain("Acme Corp");
    expect(audit.html).toContain("90% readiness score");

    const otp = dprOtpEmail("987654");
    expect(otp.subject).toContain("verification code");
    expect(otp.html).toContain("987654");

    const verify = verificationEmail("https://example.com/verify?token=123");
    expect(verify.html).toContain("https://example.com/verify?token=123");

    const invite = invitationEmail(
      "John",
      "Acme",
      "https://example.com/join",
      "Alice",
    );
    expect(invite.subject).toContain("Acme");
    expect(invite.html).toContain("Alice");

    const receipt = paymentReceiptEmail(
      "Enterprise",
      4999,
      "ORD_123",
      "annual",
    );
    expect(receipt.html).toContain("4,999");
    expect(receipt.html).toContain("ORD_123");

    const welcome = welcomeEmail("Jane");
    expect(welcome.html).toContain("Jane");

    const reset = passwordResetEmail("https://example.com/reset?token=456");
    expect(reset.html).toContain("https://example.com/reset?token=456");
  });
});
