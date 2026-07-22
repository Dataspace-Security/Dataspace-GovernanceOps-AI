import { prisma } from "@/lib/prisma";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { writeAudit } from "@/lib/audit";

/**
 * Per-organisation connector credentials (Sprint: BYO-credentials). Each client
 * org stores its own provider credentials, encrypted at rest in
 * Connector.config. Resolution is org-first, falling back to platform env so
 * the existing single-tenant setup keeps working.
 *
 * Canonical credential keys (shared with the OAuth resolver):
 *   clientId · clientSecret · tenant · instance · accessKeyId · secretAccessKey · region
 */

export type CredField = {
  key: string;
  label: string;
  secret?: boolean;
  placeholder?: string;
};

/** Which credential fields each provider needs (canonical keys). */
export const CREDENTIAL_FIELDS: Record<string, CredField[]> = {
  m365: [
    {
      key: "tenant",
      label: "Directory (tenant) ID",
      placeholder: "common or GUID",
    },
    { key: "clientId", label: "Application (client) ID" },
    { key: "clientSecret", label: "Client secret", secret: true },
  ],
  azure: [
    { key: "tenant", label: "Directory (tenant) ID" },
    { key: "clientId", label: "Application (client) ID" },
    { key: "clientSecret", label: "Client secret", secret: true },
  ],
  sharepoint: [
    { key: "tenant", label: "Directory (tenant) ID" },
    { key: "clientId", label: "Application (client) ID" },
    { key: "clientSecret", label: "Client secret", secret: true },
  ],
  google: [
    { key: "clientId", label: "OAuth client ID" },
    { key: "clientSecret", label: "OAuth client secret", secret: true },
  ],
  jira: [
    { key: "clientId", label: "OAuth client ID" },
    { key: "clientSecret", label: "OAuth client secret", secret: true },
  ],
  servicenow: [
    {
      key: "instance",
      label: "Instance",
      placeholder: "acme (→ acme.service-now.com)",
    },
    { key: "clientId", label: "OAuth client ID" },
    { key: "clientSecret", label: "OAuth client secret", secret: true },
  ],
  aws: [
    { key: "accessKeyId", label: "Access key ID" },
    { key: "secretAccessKey", label: "Secret access key", secret: true },
    { key: "region", label: "Region", placeholder: "ap-south-1" },
  ],
};

/** Platform-env fallback per canonical key, by provider. */
const ENV_KEYS: Record<string, Record<string, string | string[]>> = {
  m365: {
    clientId: ["MICROSOFT_CLIENT_ID", "MS_CLIENT_ID"],
    clientSecret: ["MICROSOFT_CLIENT_SECRET", "MS_CLIENT_SECRET"],
    tenant: ["MICROSOFT_TENANT_ID", "MS_TENANT_ID"],
  },
  azure: {
    clientId: ["MICROSOFT_CLIENT_ID", "MS_CLIENT_ID"],
    clientSecret: ["MICROSOFT_CLIENT_SECRET", "MS_CLIENT_SECRET"],
    tenant: ["MICROSOFT_TENANT_ID", "MS_TENANT_ID"],
  },
  sharepoint: {
    clientId: ["MICROSOFT_CLIENT_ID", "MS_CLIENT_ID"],
    clientSecret: ["MICROSOFT_CLIENT_SECRET", "MS_CLIENT_SECRET"],
    tenant: ["MICROSOFT_TENANT_ID", "MS_TENANT_ID"],
  },
  google: {
    clientId: "GOOGLE_CLIENT_ID",
    clientSecret: "GOOGLE_CLIENT_SECRET",
  },
  jira: { clientId: "JIRA_CLIENT_ID", clientSecret: "JIRA_CLIENT_SECRET" },
  servicenow: {
    clientId: "SERVICENOW_CLIENT_ID",
    clientSecret: "SERVICENOW_CLIENT_SECRET",
    instance: "SERVICENOW_INSTANCE",
  },
  aws: {
    accessKeyId: "AWS_ACCESS_KEY_ID",
    secretAccessKey: "AWS_SECRET_ACCESS_KEY",
    region: "AWS_REGION",
  },
};

export type ResolvedCreds = Record<string, string>;

type StoredConfig = { credentials?: Record<string, string> };

function secretKeys(provider: string): Set<string> {
  return new Set(
    (CREDENTIAL_FIELDS[provider] ?? [])
      .filter((f) => f.secret)
      .map((f) => f.key),
  );
}

/** Read this org's stored credentials for a provider (secrets decrypted). */
async function getStoredCredentials(
  orgId: string,
  provider: string,
): Promise<Record<string, string>> {
  const connector = await prisma.connector.findUnique({
    where: { orgId_provider: { orgId, provider } },
    select: { config: true },
  });
  const stored = (connector?.config as StoredConfig | null)?.credentials ?? {};
  const secrets = secretKeys(provider);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(stored)) {
    if (!v) continue;
    out[k] = secrets.has(k) ? safeDecrypt(v) : v;
  }
  return out;
}

function safeDecrypt(v: string): string {
  try {
    return decryptSecret(v);
  } catch {
    return v;
  }
}

/**
 * Effective credentials for a provider: this org's values where present, else
 * the platform env. Used by the OAuth resolver and the AWS path.
 */
export async function effectiveProviderCreds(
  orgId: string,
  provider: string,
): Promise<ResolvedCreds> {
  const org = await getStoredCredentials(orgId, provider);
  const env = ENV_KEYS[provider] ?? {};
  const fields = CREDENTIAL_FIELDS[provider] ?? [];
  const out: ResolvedCreds = {};
  for (const f of fields) {
    const envKeys = env[f.key];
    const keys = envKeys ? (Array.isArray(envKeys) ? envKeys : [envKeys]) : [];
    const platformValue = keys.map((key) => process.env[key]).find(Boolean);
    const v = org[f.key] || platformValue;
    if (v) out[f.key] = v;
  }
  return out;
}

/** True when every required field for the provider has a value (org or env). */
export async function effectiveCredsConfigured(
  orgId: string,
  provider: string,
): Promise<boolean> {
  const fields = CREDENTIAL_FIELDS[provider] ?? [];
  // A provider with no credential fields (e.g. "manual" CSV import) is not an
  // OAuth/keyed integration — never report it as "configured for live", or the
  // UI would route it through the OAuth connect flow it doesn't support.
  if (fields.length === 0) return false;
  const creds = await effectiveProviderCreds(orgId, provider);
  // ServiceNow's "instance" is optional only in that env may default; require
  // the OAuth client pair + (instance for servicenow / tenant for MS).
  return fields.every((f) => {
    if (provider.match(/^(m365|azure|sharepoint)$/) && f.key === "tenant") {
      // tenant can fall back to "common" — treat as satisfied if any value.
      return true;
    }
    return !!creds[f.key];
  });
}

/** UI-safe view: each field's value (secrets shown only as "set" booleans). */
export async function redactedCredentials(orgId: string, provider: string) {
  const stored = await getStoredCredentials(orgId, provider);
  const secrets = secretKeys(provider);
  const fields = CREDENTIAL_FIELDS[provider] ?? [];
  return fields.map((f) => ({
    key: f.key,
    label: f.label,
    secret: !!f.secret,
    placeholder: f.placeholder ?? "",
    value: secrets.has(f.key) ? "" : (stored[f.key] ?? ""),
    isSet: !!stored[f.key],
  }));
}

/**
 * Save this org's credentials for a provider. Secret fields are encrypted;
 * a blank secret leaves the existing one untouched (so the UI never needs to
 * re-show it). Creates the Connector row if absent.
 */
export async function setOrgCredentials(
  orgId: string,
  provider: string,
  values: Record<string, string>,
  actorId: string | null,
): Promise<void> {
  if (!CREDENTIAL_FIELDS[provider]) throw new Error("Unknown provider");
  const existing = await prisma.connector.findUnique({
    where: { orgId_provider: { orgId, provider } },
    select: { config: true },
  });
  const prior = (existing?.config as StoredConfig | null)?.credentials ?? {};

  const next: Record<string, string> = { ...prior };
  for (const f of CREDENTIAL_FIELDS[provider]) {
    const raw = (values[f.key] ?? "").trim();
    if (f.secret) {
      if (raw) next[f.key] = encryptSecret(raw); // only overwrite when provided
    } else {
      next[f.key] = raw;
    }
  }

  await prisma.connector.upsert({
    where: { orgId_provider: { orgId, provider } },
    update: { config: { credentials: next } },
    create: {
      orgId,
      provider,
      status: "disconnected",
      config: { credentials: next },
    },
  });
  await writeAudit(
    actorId,
    "connector.credentials.update",
    `${orgId}:${provider}`,
  );
}
