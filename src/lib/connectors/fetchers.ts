import type { EvidenceDraft } from "./registry";

/**
 * Live evidence fetchers (P1-1). When a connector has a valid OAuth access
 * token, sync calls the provider's real API and turns the response into
 * evidence drafts — instead of synthesising mock evidence. Each fetcher is
 * defensive: any network/parse failure (or a provider with no real adapter
 * yet) returns null, and sync falls back to mock so the UX never breaks.
 *
 * Only Bearer-token providers are wired here. AWS authenticates with SigV4
 * request signing (not a Bearer token) and needs the AWS SDK for a correct
 * implementation — it stays in mock mode until that lands.
 */

export type LiveContext = {
  accessToken: string;
};

export type EvidenceFetcher = (
  ctx: LiveContext,
) => Promise<EvidenceDraft[] | null>;

const GRAPH = "https://graph.microsoft.com/v1.0";

async function graphGet(token: string, path: string): Promise<unknown | null> {
  try {
    const res = await fetch(`${GRAPH}${path}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Microsoft Graph (m365 / azure / sharepoint). Pulls a few read-only security
 * posture signals as evidence. Each call is independent so a partial failure
 * still yields whatever succeeded.
 */
const microsoftGraphFetcher: EvidenceFetcher = async ({ accessToken }) => {
  const drafts: EvidenceDraft[] = [];

  const ca = (await graphGet(
    accessToken,
    "/identity/conditionalAccess/policies?$select=displayName,state",
  )) as { value?: { displayName?: string; state?: string }[] } | null;
  if (ca?.value) {
    const enabled = ca.value.filter((p) => p.state === "enabled").length;
    drafts.push({
      label: `Conditional Access policies (${enabled} enabled)`,
      categoryHint: "security",
      note: "Collected from Microsoft Graph identity/conditionalAccess.",
    });
  }

  const score = (await graphGet(
    accessToken,
    "/security/secureScores?$top=1",
  )) as { value?: { currentScore?: number; maxScore?: number }[] } | null;
  const s = score?.value?.[0];
  if (s && typeof s.currentScore === "number") {
    drafts.push({
      label: `Microsoft Secure Score ${s.currentScore}/${s.maxScore ?? "?"}`,
      categoryHint: "security",
      note: "Collected from Microsoft Graph security/secureScores.",
    });
  }

  const audit = await graphGet(
    accessToken,
    "/auditLogs/directoryAudits?$top=1",
  );
  if (audit) {
    drafts.push({
      label: "Directory audit logging enabled",
      categoryHint: "governance",
      note: "Verified Microsoft Graph auditLogs/directoryAudits is accessible.",
    });
  }

  return drafts.length > 0 ? drafts : null;
};

/** Google Workspace (Admin SDK). Bearer-token read-only posture signals. */
const googleFetcher: EvidenceFetcher = async ({ accessToken }) => {
  const drafts: EvidenceDraft[] = [];
  const get = async (url: string): Promise<unknown | null> => {
    try {
      const res = await fetch(url, {
        headers: { authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  };

  const users = (await get(
    "https://admin.googleapis.com/admin/directory/v1/users?maxResults=1&customer=my_customer",
  )) as { users?: unknown[] } | null;
  if (users) {
    drafts.push({
      label: "Directory user inventory accessible",
      categoryHint: "governance",
      note: "Verified Google Admin Directory API is accessible.",
    });
  }

  const report = await get(
    "https://admin.googleapis.com/admin/reports/v1/activity/users/all/applications/login?maxResults=1",
  );
  if (report) {
    drafts.push({
      label: "Login activity audit report accessible",
      categoryHint: "security",
      note: "Verified Google Admin Reports (login) API is accessible.",
    });
  }

  return drafts.length > 0 ? drafts : null;
};

/** Provider → live fetcher. Absent = no real adapter yet (mock fallback). */
const FETCHERS: Record<string, EvidenceFetcher> = {
  m365: microsoftGraphFetcher,
  azure: microsoftGraphFetcher,
  sharepoint: microsoftGraphFetcher,
  google: googleFetcher,
};

export function getFetcher(providerKey: string): EvidenceFetcher | undefined {
  return FETCHERS[providerKey];
}

/** True when a provider has a real (Bearer-token) live adapter. */
export function hasLiveFetcher(providerKey: string): boolean {
  return providerKey in FETCHERS;
}
