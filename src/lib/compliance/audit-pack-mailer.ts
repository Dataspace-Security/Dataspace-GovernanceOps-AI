import { getAuditPack, buildAuditPackPdf } from "./audit-pack";
import { sendEmail, auditPackEmail } from "@/lib/mail";

/**
 * Generate the org's Audit Pack PDF and email it (as an attachment) to the
 * given recipients. Internal delivery, so the full pack — including the
 * activity trail — is included. Returns the send result ({ dev: true } when no
 * email key is configured).
 */
export async function emailAuditPack(
  orgId: string,
  recipients: string[],
  framework: string | null = null,
) {
  const pack = await getAuditPack(orgId, { framework });
  const bytes = await buildAuditPackPdf(pack);
  const summaryLine = `Trust Score ${pack.summary.trustScore}/100 · audit-ready ${pack.summary.auditReadyAvg}% · ${pack.summary.openItems} open item(s).`;
  const { subject, html } = auditPackEmail(pack.org, summaryLine);
  return sendEmail({
    to: recipients,
    subject,
    html,
    attachments: [
      { filename: "dpdp-audit-pack.pdf", content: Buffer.from(bytes) },
    ],
  });
}
