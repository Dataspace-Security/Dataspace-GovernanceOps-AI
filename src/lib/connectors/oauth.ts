import { createHmac, timingSafeEqual } from "crypto";
import type { ResolvedCreds } from "./credentials";

/**
 * Live connector OAuth framework. Endpoint config + credential detection now
 * operate on **resolved credentials** (this org's stored values, falling back
 * to platform env — see connectors/credentials.ts). A provider stays in mock
 * mode until its client id/secret (or AWS keys) are present. Tokens are
 * persisted encrypted via connectors/tokens.ts.
 */

export type OAuthConfig = {
  /** Authorize endpoint (may use creds, e.g. MS tenant / ServiceNow instance). */
  authorizeUrl: (c: ResolvedCreds) => string | null;
  tokenUrl: (c: ResolvedCreds) => string | null;
  scopes: string;
  /** Extra static params appended to the authorize URL. */
  extraAuthParams?: Record<string, string>;
};

const ms = (path: string) => (c: ResolvedCreds) => {
  const tenant = c.tenant || "common";
  return `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/${path}`;
};

const snow = (path: string) => (c: ResolvedCreds) =>
  c.instance ? `https://${c.instance}.service-now.com/${path}` : null;

export const OAUTH_PROVIDERS: Record<string, OAuthConfig> = {
  m365: {
    authorizeUrl: ms("authorize"),
    tokenUrl: ms("token"),
    scopes: "openid offline_access https://graph.microsoft.com/.default",
  },
  azure: {
    authorizeUrl: ms("authorize"),
    tokenUrl: ms("token"),
    scopes: "openid offline_access https://management.azure.com/.default",
  },
  sharepoint: {
    authorizeUrl: ms("authorize"),
    tokenUrl: ms("token"),
    scopes: "openid offline_access https://graph.microsoft.com/.default",
  },
  google: {
    authorizeUrl: () => "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: () => "https://oauth2.googleapis.com/token",
    scopes:
      "https://www.googleapis.com/auth/admin.reports.audit.readonly https://www.googleapis.com/auth/admin.directory.user.readonly",
    extraAuthParams: { access_type: "offline", prompt: "consent" },
  },
  jira: {
    authorizeUrl: () => "https://auth.atlassian.com/authorize",
    tokenUrl: () => "https://auth.atlassian.com/oauth/token",
    scopes: "read:jira-work write:jira-work offline_access",
    extraAuthParams: { audience: "api.atlassian.com", prompt: "consent" },
  },
  servicenow: {
    authorizeUrl: snow("oauth_auth.do"),
    tokenUrl: snow("oauth_token.do"),
    scopes: "useraccount",
  },
};

const DEFAULT_TIMEOUT_MS = 20_000;

function withTimeout(timeoutMs: number): {
  signal: AbortSignal;
  clear: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return {
    signal: controller.signal,
    clear: () => clearTimeout(timer),
  };
}

/**
 * True when the resolved credentials are complete for the provider. AWS uses
 * access keys; OAuth providers need a client id/secret + a resolvable endpoint.
 */
export function providerCredsConfigured(
  key: string,
  creds: ResolvedCreds,
): boolean {
  if (key === "aws") return !!creds.accessKeyId && !!creds.secretAccessKey;
  const cfg = OAUTH_PROVIDERS[key];
  if (!cfg) return false;
  return (
    !!creds.clientId &&
    !!creds.clientSecret &&
    !!cfg.authorizeUrl(creds) &&
    !!cfg.tokenUrl(creds)
  );
}

// ── Signed state (CSRF protection) ───────────────────────────────────
function stateKey(): string {
  const key = process.env.APP_ENCRYPTION_KEY;
  if (key) return key;
  // Fail closed in production: a predictable signing key would let an attacker
  // forge OAuth state and bind their token to a victim's org. Local dev only.
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "APP_ENCRYPTION_KEY is required to sign OAuth state in production",
    );
  }
  return "dev-state-key";
}

/** Constant-time string compare (avoids timing-leak signature forgery). */
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function encodeState(orgId: string, provider: string): string {
  const payload = Buffer.from(JSON.stringify({ orgId, provider })).toString(
    "base64url",
  );
  const sig = createHmac("sha256", stateKey())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function decodeState(
  state: string,
): { orgId: string; provider: string } | null {
  const [payload, sig] = state.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", stateKey())
    .update(payload)
    .digest("base64url");
  if (!safeEqual(sig, expected)) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

/** Build the provider's OAuth consent URL, or null if not configured/OAuth. */
export function buildAuthUrl(
  key: string,
  redirectUri: string,
  state: string,
  creds: ResolvedCreds,
): string | null {
  const cfg = OAUTH_PROVIDERS[key];
  if (!cfg || !providerCredsConfigured(key, creds)) return null;
  const base = cfg.authorizeUrl(creds);
  if (!base) return null;
  const params = new URLSearchParams({
    client_id: creds.clientId!,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: cfg.scopes,
    state,
    ...(cfg.extraAuthParams ?? {}),
  });
  return `${base}?${params.toString()}`;
}

export type OAuthTokens = {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
};

async function postTokenRequest(
  tokenUrl: string,
  form: URLSearchParams,
): Promise<Response | null> {
  const { signal, clear } = withTimeout(DEFAULT_TIMEOUT_MS);
  try {
    return await fetch(tokenUrl, {
      method: "POST",
      signal,
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: form,
    });
  } catch {
    return null;
  } finally {
    clear();
  }
}

/** Exchange an authorization code for tokens (real provider call). */
export async function exchangeCode(
  key: string,
  code: string,
  redirectUri: string,
  creds: ResolvedCreds,
): Promise<OAuthTokens | null> {
  const cfg = OAUTH_PROVIDERS[key];
  if (!cfg || !providerCredsConfigured(key, creds)) return null;
  const tokenUrl = cfg.tokenUrl(creds);
  if (!tokenUrl) return null;

  const res = await postTokenRequest(
    tokenUrl,
    new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: creds.clientId!,
      client_secret: creds.clientSecret!,
    }),
  );
  if (!res || !res.ok) return null;
  const j = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!j.access_token) return null;
  return {
    accessToken: j.access_token,
    refreshToken: j.refresh_token ?? null,
    expiresAt: j.expires_in ? new Date(Date.now() + j.expires_in * 1000) : null,
  };
}

/**
 * Exchange a refresh token for a fresh access token (P3-6). Used by sync when
 * the stored access token has expired. The provider may not rotate the refresh
 * token; keep the old one if it doesn't return a new one.
 */
export async function refreshAccessToken(
  key: string,
  refreshToken: string,
  creds: ResolvedCreds,
): Promise<OAuthTokens | null> {
  const cfg = OAUTH_PROVIDERS[key];
  if (!cfg || !providerCredsConfigured(key, creds)) return null;
  const tokenUrl = cfg.tokenUrl(creds);
  if (!tokenUrl) return null;

  const res = await postTokenRequest(
    tokenUrl,
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: creds.clientId!,
      client_secret: creds.clientSecret!,
    }),
  );
  if (!res || !res.ok) return null;
  const j = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!j.access_token) return null;
  return {
    accessToken: j.access_token,
    refreshToken: j.refresh_token ?? refreshToken,
    expiresAt: j.expires_in ? new Date(Date.now() + j.expires_in * 1000) : null,
  };
}
