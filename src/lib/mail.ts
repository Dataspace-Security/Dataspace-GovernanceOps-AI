// Thin email helper. Uses ZeptoMail when ZEPTOMAIL_API_KEY is set; otherwise
// logs the message to the server console so flows are testable in development.

const ZEPTOMAIL_API_KEY = process.env.ZEPTOMAIL_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM ?? "noreply@dataspacesecurity.com";
const ZEPTOMAIL_BASE =
  process.env.ZEPTOMAIL_URL ?? "https://api.zeptomail.in/v1.1";
const SEND_ENDPOINT = `${ZEPTOMAIL_BASE}/email`;
const EMAIL_TIMEOUT_MS = 20_000;

export const emailEnabled = Boolean(process.env.ZEPTOMAIL_API_KEY);

type EmailAttachment = { filename: string; content: Buffer };
type SendArgs = {
  to: string | string[];
  subject: string;
  html: string;
  attachments?: EmailAttachment[];
};

export function parseFromAddress(fromStr: string): {
  address: string;
  name: string;
} {
  const raw = fromStr.trim();
  const match = raw.match(/^(.+?)\s*<(.+?)>$/);
  if (match && match[2]?.trim()) {
    const rawName = match[1].trim().replace(/^["']|["']$/g, "");
    return {
      name: rawName || "Dataspace GovernanceOps AI",
      address: match[2].trim(),
    };
  }
  if (raw.includes("@")) {
    return {
      name: "Dataspace GovernanceOps AI",
      address: raw,
    };
  }
  return {
    name: "Dataspace GovernanceOps AI",
    address: "noreply@dataspacesecurity.com",
  };
}

function getZeptoAuthHeader(rawKey: string): string {
  const key = rawKey.replace(/^Zoho-enczapikey\s+/i, "").trim();
  return `Zoho-enczapikey ${key}`;
}

async function zeptoMailSend(
  to: string | string[],
  subject: string,
  html: string,
  attachments?: EmailAttachment[],
): Promise<{ dev?: boolean }> {
  const apiKey = process.env.ZEPTOMAIL_API_KEY;
  const emailFrom = process.env.EMAIL_FROM ?? "noreply@dataspacesecurity.com";
  const zeptoBase =
    process.env.ZEPTOMAIL_URL ?? "https://api.zeptomail.in/v1.1";
  const sendEndpoint = `${zeptoBase}/email`;

  const recipients = Array.isArray(to)
    ? to.map((addr) => ({ email_address: { address: addr.trim() } }))
    : [{ email_address: { address: to.trim() } }];

  const fromInfo = parseFromAddress(emailFrom);

  const body: Record<string, unknown> = {
    from: { address: fromInfo.address, name: fromInfo.name },
    to: recipients,
    subject,
    htmlbody: html,
  };

  if (attachments?.length) {
    body.attachments = attachments.map((a) => ({
      name: a.filename,
      content: a.content.toString("base64"),
    }));
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EMAIL_TIMEOUT_MS);
  try {
    const res = await fetch(sendEndpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: getZeptoAuthHeader(apiKey!),
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `ZeptoMail send failed (${res.status}): ${text.slice(0, 300)}`,
      );
    }

    const result = (await res.json()) as { error?: string };
    if (result.error) {
      throw new Error(`ZeptoMail error: ${result.error}`);
    }

    return {};
  } finally {
    clearTimeout(timer);
  }
}

export async function sendEmail({ to, subject, html, attachments }: SendArgs) {
  if (!process.env.ZEPTOMAIL_API_KEY) {
    const recipients = Array.isArray(to) ? to.join(", ") : to;
    const files = attachments?.length
      ? ` [+${attachments.length} attachment(s): ${attachments.map((a) => a.filename).join(", ")}]`
      : "";
    console.info(
      `[mail:dev] To: ${recipients}\nSubject: ${subject}${files}\n${html.replace(/<[^>]+>/g, " ")}`,
    );
    return { dev: true };
  }

  return zeptoMailSend(to, subject, html, attachments);
}

// ── Email templates ──────────────────────────────────────────────

/** Email body for a scheduled / on-demand Audit Pack delivery. */
export function auditPackEmail(orgName: string, summaryLine: string) {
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

export function verificationEmailOtp(otp: string, base: string) {
  return {
    subject: "Verify your email — OTP code",
    html: `<p>Welcome to Dataspace GovernanceOps AI.</p>
<p>Your verification code is:</p>
<h2 style="letter-spacing:0.5em;font-family:monospace">${otp}</h2>
<p>This code expires in 24 hours. If you did not create an account, you can ignore this message.</p>
<p><a href="${base}/verify-email">Open verification page</a></p>`,
  };
}

/** Sent when an admin invites a new team member. */
export function invitationEmail(
  name: string,
  orgName: string,
  link: string,
  inviterName?: string,
) {
  const inviter = inviterName
    ? `${inviterName} has invited you`
    : "You have been invited";
  const subject = `${orgName} — ${inviter} to join`;
  const html = `<!DOCTYPE html>
<html>
<body style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
  <h2>You're invited to ${escapeHtml(orgName)}</h2>
  <p>Hi ${escapeHtml(name)},</p>
  <p>${escapeHtml(inviter)} to join <strong>${escapeHtml(orgName)}</strong> on Dataspace GovernanceOps AI.</p>
  <p style="margin: 32px 0;">
    <a href="${link}" style="background: #2563eb; color: #fff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600;">
      Accept Invitation
    </a>
  </p>
  <p style="color: #666; font-size: 14px;">This link expires in 7 days. If you didn't expect this invitation, you can ignore this email.</p>
</body>
</html>`;
  return { subject, html };
}

/** Payment receipt for a subscription plan purchase. */
export function paymentReceiptEmail(
  planName: string,
  amountInr: number,
  orderId: string,
  billingCycle: string,
) {
  return {
    subject: `Payment receipt — ${planName} subscription`,
    html: `<p>Thank you for subscribing to <strong>${escapeHtml(planName)}</strong>.</p>
<table style="border-collapse:collapse;margin:16px 0">
  <tr><td style="padding:4px 12px;border:1px solid #e5e7eb">Plan</td><td style="padding:4px 12px;border:1px solid #e5e7eb">${escapeHtml(planName)}</td></tr>
  <tr><td style="padding:4px 12px;border:1px solid #e5e7eb">Cycle</td><td style="padding:4px 12px;border:1px solid #e5e7eb">${escapeHtml(billingCycle)}</td></tr>
  <tr><td style="padding:4px 12px;border:1px solid #e5e7eb">Amount</td><td style="padding:4px 12px;border:1px solid #e5e7eb">₹${amountInr.toLocaleString("en-IN")}</td></tr>
  <tr><td style="padding:4px 12px;border:1px solid #e5e7eb">Order ID</td><td style="padding:4px 12px;border:1px solid #e5e7eb">${escapeHtml(orderId)}</td></tr>
</table>
<p>This is an automated receipt — compliance tooling, not legal advice.</p>`,
  };
}

/** Payment receipt for a framework add-on purchase. */
export function paymentReceiptEmailFramework(
  frameworkName: string,
  amountInr: number,
  orderId: string,
) {
  return {
    subject: `Payment receipt — ${frameworkName} framework`,
    html: `<p>Thank you for purchasing <strong>${escapeHtml(frameworkName)}</strong>.</p>
<table style="border-collapse:collapse;margin:16px 0">
  <tr><td style="padding:4px 12px;border:1px solid #e5e7eb">Framework</td><td style="padding:4px 12px;border:1px solid #e5e7eb">${escapeHtml(frameworkName)}</td></tr>
  <tr><td style="padding:4px 12px;border:1px solid #e5e7eb">Amount</td><td style="padding:4px 12px;border:1px solid #e5e7eb">₹${amountInr.toLocaleString("en-IN")}</td></tr>
  <tr><td style="padding:4px 12px;border:1px solid #e5e7eb">Order ID</td><td style="padding:4px 12px;border:1px solid #e5e7eb">${escapeHtml(orderId)}</td></tr>
</table>
<p>Your entitlement has been activated. This is an automated receipt — compliance tooling, not legal advice.</p>`,
  };
}

/** Welcome email sent after email verification. */
export function welcomeEmail(name: string) {
  return {
    subject: "Welcome to Dataspace GovernanceOps AI",
    html: `<p>Hi ${escapeHtml(name)},</p>
<p>Your email has been verified. You're all set.</p>
<p>From here you can:</p>
<ul>
  <li>Set up your compliance frameworks (DPDP Act, SEBI CSCRF, ISO 27001)</li>
  <li>Run assessments and track controls</li>
  <li>Manage data principal requests</li>
  <li>Generate audit packs and reports</li>
</ul>
<p>Questions? Reply to this email and we'll help.</p>`,
  };
}

/** Reminder for pending team invitations. */
export function teamInviteReminder(
  name: string,
  orgName: string,
  signupLink: string,
) {
  return {
    subject: `Reminder: Join ${orgName} on Dataspace GovernanceOps AI`,
    html: `<p>Hi ${escapeHtml(name)},</p>
<p>This is a reminder that you've been invited to <strong>${escapeHtml(orgName)}</strong> on Dataspace GovernanceOps AI.</p>
<p><a href="${signupLink}">Accept invitation</a></p>
<p>The link expires in 7 days. If you no longer need access, you can ignore this message.</p>`,
  };
}

/** Password reset email. */
/** One-time code for the OTP-based password reset (emailOTP plugin, type "forget-password"). */
export function passwordResetOtpEmail(otp: string) {
  return {
    subject: "Your password reset code — Dataspace GovernanceOps AI",
    html: `<p>We received a request to reset your password.</p>
<p>Your reset code is:</p>
<h2 style="letter-spacing:0.5em;font-family:monospace">${otp}</h2>
<p>This code expires in 10 minutes. If you did not request a reset, you can safely ignore this email — your password will not change.</p>`,
  };
}

export function passwordResetEmail(resetLink: string) {
  return {
    subject: "Reset your Dataspace GovernanceOps AI password",
    html: `<p>We received a request to reset your password.</p>
<p><a href="${resetLink}">Click here to reset your password</a></p>
<p>If you did not request a password reset, you can safely ignore this email.</p>`,
  };
}

/** One day before the free trial ends. */
export function trialEndingSoonEmail(
  orgName: string,
  daysLeft: number,
  billingUrl: string,
) {
  return {
    subject: `Your free trial ends in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`,
    html: `<p>Hi,</p>
<p>Your Professional free trial for <strong>${escapeHtml(orgName)}</strong> ends in
<strong>${daysLeft} day${daysLeft === 1 ? "" : "s"}</strong>.</p>
<p>Purchase a plan now to keep assessments, governance tools, and full access without interruption.</p>
<p style="margin:28px 0">
  <a href="${billingUrl}" style="background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">
    Purchase a plan
  </a>
</p>
<p style="color:#666;font-size:14px">If you already upgraded, you can ignore this message.</p>`,
  };
}

/** Sent when the free trial has ended and the org is back on Free. */
export function trialEndedEmail(orgName: string, billingUrl: string) {
  return {
    subject: "Your free trial has ended — purchase a plan to continue",
    html: `<p>Hi,</p>
<p>Your Professional free trial for <strong>${escapeHtml(orgName)}</strong> has ended.
Your organisation is now on the Free plan.</p>
<p>Purchase a paid plan to restore full access to assessments, governance, and premium features.</p>
<p style="margin:28px 0">
  <a href="${billingUrl}" style="background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">
    View plans
  </a>
</p>`,
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
