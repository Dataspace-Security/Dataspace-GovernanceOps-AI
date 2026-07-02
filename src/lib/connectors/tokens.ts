import { prisma } from "@/lib/prisma";
import { encryptSecret, decryptSecret } from "@/lib/crypto";

/**
 * Connector OAuth token persistence — always routed through encryptSecret /
 * decryptSecret so tokens are encrypted at rest (AES-256-GCM, keyed by
 * APP_ENCRYPTION_KEY). The real per-provider OAuth flows (Sprint 24 fast-follow)
 * MUST write tokens via setConnectorTokens, never directly.
 */

export async function setConnectorTokens(
  connectorId: string,
  tokens: {
    accessToken?: string | null;
    refreshToken?: string | null;
    expiresAt?: Date | null;
  },
): Promise<void> {
  await prisma.connector.update({
    where: { id: connectorId },
    data: {
      accessToken:
        tokens.accessToken != null ? encryptSecret(tokens.accessToken) : null,
      refreshToken:
        tokens.refreshToken != null ? encryptSecret(tokens.refreshToken) : null,
      expiresAt: tokens.expiresAt ?? null,
      status: "connected",
    },
  });
}

export function readConnectorTokens(connector: {
  accessToken: string | null;
  refreshToken: string | null;
}): { accessToken: string | null; refreshToken: string | null } {
  return {
    accessToken: connector.accessToken
      ? decryptSecret(connector.accessToken)
      : null,
    refreshToken: connector.refreshToken
      ? decryptSecret(connector.refreshToken)
      : null,
  };
}
