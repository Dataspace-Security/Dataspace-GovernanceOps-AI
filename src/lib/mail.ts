// Thin email helper. Uses Resend when RESEND_API_KEY is set; otherwise logs
// the message to the server console so flows are testable in development.
import { Resend } from "resend";
import { escapeHtml } from "@/lib/utils";

const apiKey = process.env.RESEND_API_KEY;
const from =
  process.env.EMAIL_FROM ?? "Dataspace GovernanceOps AI <noreply@example.com>";

export const emailEnabled = Boolean(apiKey);

type EmailAttachment = { filename: string; content: Buffer };
type SendArgs = {
  to: string | string[];
  subject: string;
  html: string;
  attachments?: EmailAttachment[];
};

export async function sendEmail({ to, subject, html, attachments }: SendArgs) {
  if (!apiKey) {
    const recipients = Array.isArray(to) ? to.join(", ") : to;
    const files = attachments?.length
      ? ` [+${attachments.length} attachment(s): ${attachments.map((a) => a.filename).join(", ")}]`
      : "";
    console.info(
      `[mail:dev] To: ${recipients}\nSubject: ${subject}${files}\n${html.replace(/<[^>]+>/g, " ")}`,
    );
    return { dev: true };
  }
  const resend = new Resend(apiKey);
  const result = await resend.emails.send({
    from,
    to,
    subject,
    html,
    attachments,
  });
  // Resend reports failures in-band — surface them so callers can react
  // instead of silently dead-ending flows that depend on the email arriving.
  if (result.error) {
    throw new Error(
      `Email send failed: ${result.error.name}: ${result.error.message}`,
    );
  }
  return result;
}

/** Email body for a scheduled / on-demand Audit Pack delivery. */
export function auditPackEmail(orgName: string, summaryLine: string) {
  // orgName is user-controlled (org display name) — escape it before it enters
  // the HTML email body to prevent stored markup / phishing-link injection.
  const safeOrg = escapeHtml(orgName);
  return {
    subject: `DPDP Audit Pack — ${orgName}`,
    html: `<p>Attached is the latest DPDP Audit Pack for <strong>${safeOrg}</strong>.</p>
<p>${escapeHtml(summaryLine)}</p>
<p>This is an automated compliance snapshot — awareness &amp; readiness tooling, not legal advice.</p>`,
  };
}

/** S46-1 — OTP for verifying a public Data Principal Request (§8(2)). */
export function dprOtpEmail(otp: string) {
  return {
    subject: "Your data-request verification code",
    html: `<p>Use this code to verify your data principal request:</p>
<p style="font-size:24px;font-weight:bold;letter-spacing:4px">${otp}</p>
<p>The code expires in 15 minutes. If you did not submit a request, you can ignore this message — no request has been filed.</p>`,
  };
}

export function verificationEmail(link: string) {
  return {
    subject: "Verify your Dataspace GovernanceOps AI email",
    html: `<p>Welcome to Dataspace GovernanceOps AI.</p>
<p>Please confirm your email address by clicking the link below:</p>
<p><a href="${link}">Verify my email</a></p>
<p>If you did not create an account, you can ignore this message.</p>`,
  };
}
