import { prisma } from "@/lib/prisma";
import { slaDueFor } from "@/lib/dsr/sla";
import { withdrawalErasureDecision } from "./withdrawal";

/**
 * S46-2 — DB side of the consent-withdrawal → erasure linkage. Called from every
 * ledger write path that records a withdrawal (public consent page, Consent
 * Manager webhook, DPR resolve). Best-effort: a failure here must never fail the
 * ledger write itself, so callers wrap it in try/catch.
 *
 * When the subject has no remaining granted purpose (and no consent_withdrawn
 * legal-hold policy applies), an internal erasure DsrRequest is opened so the
 * §8(7)(a) obligation lands on the DPR worklist with a 30-day SLA.
 */
export async function onConsentWithdrawn(
  orgId: string,
  subjectRef: string,
  purposeId: string,
): Promise<{ created: boolean; reason: string }> {
  const [entries, policies, existing] = await Promise.all([
    prisma.consentEntry.findMany({
      where: { orgId, subjectRef },
      select: {
        subjectRef: true,
        purposeId: true,
        granted: true,
        createdAt: true,
      },
    }),
    prisma.retentionPolicy.findMany({
      where: { orgId, trigger: "consent_withdrawn" },
      select: { trigger: true, scope: true, targetRef: true, legalHold: true },
    }),
    // Idempotency: one open auto-created erasure request per subject is enough.
    prisma.dsrRequest.findFirst({
      where: {
        orgId,
        type: "erasure",
        source: "consent_withdrawal",
        principalEmail: subjectRef,
        closedAt: null,
      },
      select: { id: true },
    }),
  ]);

  if (existing) return { created: false, reason: "already_open" };

  const decision = withdrawalErasureDecision(
    entries,
    subjectRef,
    purposeId,
    policies,
  );
  if (decision !== "create_erasure")
    return { created: false, reason: decision };

  const now = new Date();
  await prisma.dsrRequest.create({
    data: {
      orgId,
      type: "erasure",
      principalName: subjectRef,
      principalEmail: subjectRef,
      details:
        "Auto-created on consent withdrawal: no remaining granted purpose for this data principal — erase personal data unless another lawful basis or legal retention duty applies (DPDP §8(7)(a); UC-CON-02 / UC-DLC-02).",
      source: "consent_withdrawal",
      // System-created follow-up, not a portal submission — no OTP involved.
      identityVerified: false,
      slaDueAt: slaDueFor("erasure", now),
      events: {
        create: {
          action: "submitted",
          note: "Auto-created by consent-withdrawal trigger",
        },
      },
    },
  });
  return { created: true, reason: "create_erasure" };
}
