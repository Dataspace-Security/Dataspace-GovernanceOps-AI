import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { decryptSecret } from "@/lib/crypto";
import {
  verifySignature,
  normalizeAction,
} from "@/lib/governance/consent-manager";
import { onConsentWithdrawn } from "@/lib/consent/erasure-hook";

/**
 * Inbound Consent Manager webhook (DPDP §6; CM). No session auth — the request
 * is authenticated by an HMAC signature over the raw body (header `x-cm-signature`)
 * verified against the org's stored shared secret. FAIL-CLOSED: a missing/invalid
 * signature is logged as an unverified event and NEVER mutates the consent ledger;
 * only a verified `withdraw`/`grant` for a known purpose updates ConsentEntry.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  if (!rateLimit(`cm-webhook:${clientIp(req)}`, 60, 60_000).ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const config = await prisma.consentManagerConfig.findUnique({
    where: { webhookToken: token },
    select: { orgId: true, enabled: true, secretEnc: true },
  });
  // Disabled or unknown token → 404 (no information leak).
  if (!config || !config.enabled) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const orgId = config.orgId;

  // Raw body is required so the signature is verified over exactly what was sent.
  const raw = await req.text();
  const signature =
    req.headers.get("x-cm-signature") || req.headers.get("x-signature");
  let secret: string | null = null;
  if (config.secretEnc) {
    try {
      secret = decryptSecret(config.secretEnc);
    } catch {
      secret = null;
    }
  }
  const verified = verifySignature(raw, signature, secret);

  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const action = normalizeAction(body.action);
  const subjectRef =
    typeof body.subjectRef === "string" ? body.subjectRef.slice(0, 200) : null;
  const purposeRef =
    typeof body.purposeRef === "string" ? body.purposeRef.slice(0, 200) : null;
  const payloadHash = createHash("sha256").update(raw, "utf8").digest("hex");

  // Always record the event (verified flag captures the signature outcome).
  await prisma.consentManagerEvent.create({
    data: { orgId, action, subjectRef, purposeRef, verified, payloadHash },
  });

  // Fail-closed: only a verified event touches the consent ledger.
  if (!verified) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  if (
    (action === "withdraw" || action === "grant") &&
    purposeRef &&
    subjectRef
  ) {
    // The purpose must belong to this org (IDOR-safe).
    const purpose = await prisma.consentPurposeDef.findFirst({
      where: { id: purposeRef, orgId },
      select: { id: true, noticeVersion: true },
    });
    if (purpose) {
      await prisma.consentEntry.create({
        data: {
          orgId,
          purposeId: purpose.id,
          subjectRef,
          granted: action === "grant",
          noticeVersion: purpose.noticeVersion,
          source: "consent-manager",
        },
      });
      // S46-2: a verified withdrawal may leave the subject with no remaining
      // granted purpose — open the §8(7)(a) erasure follow-up. Best-effort.
      // verified: this webhook is HMAC signature-checked (fail-closed), so the
      // withdrawal provably comes from the org's Consent Manager.
      if (action === "withdraw") {
        try {
          await onConsentWithdrawn(orgId, subjectRef, purpose.id, {
            verified: true,
          });
        } catch (e) {
          console.error("consent-withdrawal erasure hook failed", e);
        }
      }
    }
  }

  return NextResponse.json({ ok: true });
}
