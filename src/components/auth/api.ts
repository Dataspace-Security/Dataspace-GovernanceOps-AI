import { csrfHeaders } from "@/lib/csrf";
import type { LookupResponse } from "@/app/api/auth/lookup/route";
import type { LandingResponse } from "@/app/api/auth/landing/route";
import type { FieldErrors } from "./useAuthFlow";

export type { LookupResponse, LandingResponse };

/**
 * Every helper resolves to a Result — nothing here throws into the UI.
 * `fieldErrors` is populated from zod `issues.fieldErrors` (422 responses)
 * so steps can show messages under the matching input.
 */
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number; fieldErrors?: FieldErrors };

const NETWORK_ERROR =
  "Can't reach the server. Check your connection and try again.";
const RATE_LIMIT_ERROR =
  "Too many attempts. Please wait a moment and try again.";
const GENERIC_ERROR = "Something went wrong. Please try again.";

interface ErrorBody {
  error?: string;
  issues?: { fieldErrors?: Record<string, string[] | undefined> };
}

function flattenFieldErrors(body: ErrorBody): FieldErrors | undefined {
  const raw = body.issues?.fieldErrors;
  if (!raw) return undefined;
  const entries = Object.entries(raw)
    .filter(([, msgs]) => msgs && msgs.length > 0)
    .map(([field, msgs]) => [field, msgs![0]!] as const);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

async function request<T>(
  path: string,
  init: RequestInit,
): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: "include",
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...csrfHeaders(),
        ...init.headers,
      },
    });
  } catch {
    return { ok: false, error: NETWORK_ERROR, status: 0 };
  }

  const json = (await res.json().catch(() => ({}))) as T & ErrorBody;
  if (res.ok && !json.error) return { ok: true, data: json };

  const fieldErrors = flattenFieldErrors(json);
  const error =
    res.status === 429
      ? RATE_LIMIT_ERROR
      : (fieldErrors && Object.values(fieldErrors).join(" ")) ||
        json.error ||
        GENERIC_ERROR;
  return { ok: false, error, status: res.status, fieldErrors };
}

const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: "POST", body: JSON.stringify(body) });

export function lookupEmail(email: string) {
  return post<LookupResponse>("/api/auth/lookup", { email });
}

export function verifyOtp(email: string, otp: string) {
  return post<{ ok: true; verified: true }>("/api/auth/verify", { email, otp });
}

export function resendOtp(email: string) {
  return post<{ ok: true }>("/api/auth/resend-verification", { email });
}

export interface OnboardingInput {
  orgName: string;
  phone: string;
  name?: string;
  consent: boolean;
  termsAccepted: boolean;
}

export function completeOnboarding(input: OnboardingInput) {
  return post<{ ok: true; orgId: string }>("/api/auth/onboarding", input);
}

/**
 * AUTHZ-02: the 256-bit invite link token (from the invitation email) is
 * required alongside the code. Without a valid, unexpired, email-bound
 * token the code is never issued / accepted.
 */
export function sendInviteOtp(email: string, inviteToken?: string) {
  return post<{ ok: true }>("/api/auth/invite/otp", {
    email,
    token: inviteToken ?? "",
  });
}

export interface AcceptInviteInput {
  email: string;
  otp: string;
  token?: string;
  name: string;
  password: string;
  consent: boolean;
  termsAccepted: boolean;
}

export function acceptInvite(input: AcceptInviteInput) {
  return post<{ ok: true }>("/api/auth/invite/accept", input);
}

/** Policy check (length + HIBP breach) before a new user's code is sent. */
export function checkPassword(password: string) {
  return post<{ ok: true }>("/api/auth/password-check", { password });
}

/** First credential for a just-verified account that chose the password method. */
export function setInitialPassword(password: string) {
  return post<{ ok: true }>("/api/auth/set-password", { password });
}

/** Where the signed-in user should go next (hierarchy-aware). */
export function fetchLanding() {
  return request<LandingResponse>("/api/auth/landing", { method: "GET" });
}
