import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";

export type ConsentManagerConfigRow = {
  provider: string | null;
  endpointUrl: string | null;
  enabled: boolean;
  /** Whether a shared secret is stored (never the secret itself). */
  hasSecret: boolean;
  /** Public routing token for the inbound webhook (not a secret). */
  webhookToken: string | null;
};

export type ConsentManagerEventRow = {
  id: string;
  action: string;
  subjectRef: string | null;
  purposeRef: string | null;
  verified: boolean;
  createdAt: string;
};

export async function getConsentManagerConfig(
  orgId: string,
): Promise<ConsentManagerConfigRow | null> {
  const c = await prisma.consentManagerConfig.findUnique({ where: { orgId } });
  if (!c) return null;
  return {
    provider: c.provider,
    endpointUrl: c.endpointUrl,
    enabled: c.enabled,
    hasSecret: !!c.secretEnc,
    webhookToken: c.webhookToken,
  };
}

export async function getConsentManagerEvents(
  orgId: string,
  take = 50,
): Promise<ConsentManagerEventRow[]> {
  const rows = await prisma.consentManagerEvent.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    take,
  });
  return rows.map((e) => ({
    id: e.id,
    action: e.action,
    subjectRef: e.subjectRef,
    purposeRef: e.purposeRef,
    verified: e.verified,
    createdAt: e.createdAt.toISOString().slice(0, 16).replace("T", " "),
  }));
}

export type ConsentManagerSummary = {
  config: ConsentManagerConfigRow | null;
  events: ConsentManagerEventRow[];
  tally: { total: number; verified: number; withdrawals: number };
};

export async function getConsentManagerSummary(
  orgId: string,
): Promise<ConsentManagerSummary> {
  const [config, events, all] = await Promise.all([
    getConsentManagerConfig(orgId),
    getConsentManagerEvents(orgId),
    prisma.consentManagerEvent.findMany({
      where: { orgId },
      select: { verified: true, action: true },
    }),
  ]);
  return {
    config,
    events,
    tally: {
      total: all.length,
      verified: all.filter((e) => e.verified).length,
      withdrawals: all.filter((e) => e.action === "withdraw").length,
    },
  };
}

/**
 * Internal: the decrypted shared secret for an org's enabled Consent Manager,
 * used only by the webhook to verify signatures. Returns null if not configured.
 */
export async function getConsentManagerSecret(
  orgId: string,
): Promise<string | null> {
  const c = await prisma.consentManagerConfig.findUnique({ where: { orgId } });
  if (!c || !c.enabled || !c.secretEnc) return null;
  try {
    return decryptSecret(c.secretEnc);
  } catch {
    return null;
  }
}
