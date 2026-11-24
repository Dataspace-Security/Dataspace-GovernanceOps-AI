"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { error as toastError, success as toastSuccess } from "@/lib/toast";
import type { Landing } from "@/lib/auth-landing-rules";
import * as api from "./api";
import { useAuthFlow, type AuthStep } from "./useAuthFlow";
import { LoginStep, type LoginSubmit } from "./steps/LoginStep";
import { DetailsStep, type DetailsValues } from "./steps/DetailsStep";
import { OtpStep } from "./steps/OtpStep";
import type { OAuthProvider } from "./steps/OAuthButtons";

interface AuthFlowProps {
  locale: string;
  /** Present when the visitor already has a session but can't enter the workspace yet. */
  initial: { email: string; name: string | null; landing: Landing } | null;
}

// Give success toasts time to render before the full-page navigation.
const POST_AUTH_REDIRECT_MS = 600;

const QUERY_FLAG_MESSAGES: Record<
  string,
  { kind: "success" | "error"; key: string }
> = {
  "verified=success": { kind: "success", key: "verifiedSuccess" },
  "verified=expired": { kind: "error", key: "verifiedExpired" },
  "verified=invalid": { kind: "error", key: "verifiedInvalid" },
  "error=OAuthAccountNotLinked": {
    kind: "error",
    key: "errorAccountNotLinked",
  },
  "error=OAuthCallback": { kind: "error", key: "errorOAuthCallback" },
  "error=AccessDenied": { kind: "error", key: "errorAccessDenied" },
};

/** What the OTP step is proving. `otp-login` = sign-in code (also creates new accounts). */
type Pending = "invited" | "otp-login" | null;

export function AuthFlow({ locale, initial }: AuthFlowProps) {
  const t = useTranslations("Auth");
  const [state, dispatch] = useAuthFlow({ step: "checking" });
  const [oauthName, setOauthName] = useState(initial?.name ?? "");
  const [orgNamePrefill, setOrgNamePrefill] = useState("");
  // What the OTP step is proving: a fresh signup or an invite acceptance.
  const [pending, setPending] = useState<Pending>(null);
  const inviteDetails = useRef<DetailsValues | null>(null);
  // AUTHZ-02: the 256-bit invite link token from the invitation email
  // (?token=). Required by /api/auth/invite/otp and /invite/accept.
  const inviteToken = useRef<string | null>(null);
  const redirectTimer = useRef<number>(undefined);

  const go = useCallback(
    (step: AuthStep) => {
      dispatch({ type: "GO", step });
    },
    [dispatch],
  );

  const fail = useCallback(
    (message: string, fieldErrors?: Record<string, string>) => {
      dispatch({ type: "FIELD_ERRORS", errors: fieldErrors ?? {} });
      toastError(message);
    },
    [dispatch],
  );

  /** Acts on a landing decision from the server. */
  const applyLanding = useCallback(
    (landing: Landing, name?: string | null, email?: string) => {
      switch (landing.kind) {
        case "verify":
          // Signed in but the mailbox was never proven: issue a code now.
          setPending(null);
          if (email) void api.resendOtp(email);
          return go("otp");
        case "onboarding":
          setOauthName(name ?? "");
          setOrgNamePrefill(landing.orgName ?? "");
          return go("onboarding");
        case "blocked":
          dispatch({ type: "GO", step: "blocked" });
          return;
        case "go":
          dispatch({ type: "GO", step: "done" });
          toastSuccess(t("welcomeBack"), t("redirecting"));
          redirectTimer.current = window.setTimeout(() => {
            window.location.href = `/${locale}${landing.path}`;
          }, POST_AUTH_REDIRECT_MS);
      }
    },
    [dispatch, go, locale, t],
  );

  // ── Query flags (email links, OAuth callback errors) → toasts ────
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    for (const [flag, msg] of Object.entries(QUERY_FLAG_MESSAGES)) {
      const [k, v] = flag.split("=") as [string, string];
      if (params.get(k) !== v) continue;
      (msg.kind === "success" ? toastSuccess : toastError)(t(msg.key));
      params.delete(k);
    }
    const url = new URL(window.location.href);
    url.search = params.toString();
    window.history.replaceState(null, "", url.toString());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  // ── Initial routing: existing session? deep link to a step? ──────
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const email = initial?.email ?? params.get("email") ?? "";
    const step = params.get("step");
    const token = params.get("token");
    if (token) inviteToken.current = token;
    // queueMicrotask keeps the state updates out of the synchronous effect body
    // (React 19 lint rule) while still routing before the first paint settles.
    queueMicrotask(() => {
      if (email) dispatch({ type: "SET_EMAIL", email });
      if (initial) return applyLanding(initial.landing, initial.name, email);
      go(step === "otp" && email ? "otp" : "login");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  useEffect(() => () => window.clearTimeout(redirectTimer.current), []);

  // ── Final routing once a session exists ───────────────────────────
  const finish = useCallback(async () => {
    dispatch({ type: "CLEAR_PASSWORD" });
    const res = await api.fetchLanding();
    if (!res.ok) return fail(res.error);
    applyLanding(res.data.landing, res.data.user.name, res.data.user.email);
  }, [applyLanding, dispatch, fail]);

  // ── Step handlers ─────────────────────────────────────────────────
  /**
   * Single-screen entry: the email decides the branch (new / invited / OAuth-only /
   * existing); for an existing account the chosen method signs in directly.
   */
  async function handleLogin({ email, method, password }: LoginSubmit) {
    dispatch({ type: "SET_EMAIL", email });
    dispatch({ type: "LOADING", loading: true });
    const res = await api.lookupEmail(email);
    if (!res.ok) return fail(res.error, res.fieldErrors);
    switch (res.data.status) {
      case "new":
        // Every new account follows the same path: prove the email with a
        // one-time code (which creates the account), then onboarding collects
        // name, organisation, mobile and consent. A password typed on this
        // screen is held and saved right after verification.
        if (method === "password" && password) {
          // Enforce the password policy now, while the field is still on
          // screen — not after the email has already been verified.
          const check = await api.checkPassword(password);
          if (!check.ok)
            return fail(
              check.error,
              check.fieldErrors ?? { password: check.error },
            );
          dispatch({ type: "HOLD_PASSWORD", password });
        }
        toastSuccess(t("newUserToast"));
        return sendLoginOtp(email);
      case "invited":
        // AUTHZ-12: the lookup no longer tells us who the invitee is or which
        // org/role — only that an invited account exists. The details step
        // shows a generic hint; the org/role become visible once the invite
        // (token + code) is completed and the user reaches the workspace.
        setPending("invited");
        return go("details");
      case "oauth":
        return fail(t("useOAuth"), { email: t("useOAuth") });
      case "password":
        if (method === "otp" && res.data.verified === false) {
          // Better Auth revokes pre-verification credentials the first time an
          // unverified account proves its email via an OTP sign-in. Send these
          // (rare, legacy) accounts through password sign-in + our own
          // verification code instead so their password survives.
          return fail(t("verifyWithPasswordFirst"), {
            email: t("verifyWithPasswordFirst"),
          });
        }
        return method === "password"
          ? signInWithPassword(email, password ?? "")
          : sendLoginOtp(email);
    }
  }

  async function signInWithPassword(email: string, password: string) {
    // Better Auth resolves with { data, error } instead of throwing.
    const { data, error } = await authClient.signIn.email({ email, password });
    if (error || !data?.user) {
      const locked = error?.code === "ACCOUNT_LOCKED";
      const message = locked
        ? (error?.message ?? t("accountLocked"))
        : error?.status === 429
          ? t("tooManyAttempts")
          : t("invalidCredentials");
      return fail(message, { password: message });
    }
    await finish();
  }

  /** Passwordless: Better Auth emailOTP plugin sends a sign-in code. */
  async function sendLoginOtp(email: string) {
    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "sign-in",
    });
    if (error) return fail(error.message ?? t("errorGeneric"));
    setPending("otp-login");
    toastSuccess(t("otpLoginSent"));
    go("otp");
  }

  async function startInviteAcceptance(values: DetailsValues) {
    dispatch({ type: "LOADING", loading: true });
    inviteDetails.current = values;
    const res = await api.sendInviteOtp(
      state.email,
      inviteToken.current ?? undefined,
    );
    if (!res.ok) return fail(res.error);
    dispatch({ type: "HOLD_PASSWORD", password: values.password });
    toastSuccess(t("otpSentShort"));
    go("otp");
  }

  async function signInHeldPassword(password: string | null) {
    if (!password) return finish();
    const { error } = await authClient.signIn.email({
      email: state.email,
      password,
    });
    if (error) {
      // Verified but sign-in failed — let them log in manually.
      return go("login");
    }
    await finish();
  }

  async function handleOtp(otp: string) {
    dispatch({ type: "LOADING", loading: true });
    if (pending === "otp-login") {
      const { error } = await authClient.signIn.emailOtp({
        email: state.email,
        otp,
      });
      if (error) {
        const message = error.message ?? t("invalidOtp");
        return fail(message, { otp: message });
      }
      if (state.password) {
        // New account that chose the password method: store the credential now.
        const res = await api.setInitialPassword(state.password);
        // 409 = credential already exists (returning user who typed a password
        // on the OTP path) — nothing to do; anything else is worth a toast but
        // must not block the user, they can set one via "Forgot password".
        if (!res.ok && res.status !== 409) toastError(res.error);
      }
      return finish();
    }
    if (pending === "invited" && inviteDetails.current) {
      const d = inviteDetails.current;
      const res = await api.acceptInvite({
        email: state.email,
        otp,
        token: inviteToken.current ?? undefined,
        name: d.name,
        password: d.password,
        consent: d.consent,
        termsAccepted: d.termsAccepted,
      });
      if (!res.ok)
        return fail(res.error, res.fieldErrors ?? { otp: res.error });
      toastSuccess(t("inviteAccepted"));
      return signInHeldPassword(d.password);
    }

    const res = await api.verifyOtp(state.email, otp);
    if (!res.ok) return fail(res.error, { otp: res.error });
    toastSuccess(t("verifiedSuccess"));
    // Existing account that was signed in but never verified: session already exists.
    await finish();
  }

  async function handleResend(): Promise<boolean> {
    if (pending === "otp-login") {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email: state.email,
        type: "sign-in",
      });
      if (error) {
        toastError(error.message ?? t("errorGeneric"));
        return false;
      }
      toastSuccess(t("resent"));
      return true;
    }
    const res =
      pending === "invited"
        ? await api.sendInviteOtp(state.email, inviteToken.current ?? undefined)
        : await api.resendOtp(state.email);
    if (!res.ok) {
      toastError(res.error);
      return false;
    }
    toastSuccess(t("resent"));
    return true;
  }

  async function handleOnboarding(values: DetailsValues) {
    dispatch({ type: "LOADING", loading: true });
    const res = await api.completeOnboarding({
      orgName: values.orgName,
      phone: values.phone,
      name: values.name,
      consent: values.consent,
      termsAccepted: values.termsAccepted,
    });
    if (!res.ok) return fail(res.error, res.fieldErrors);
    toastSuccess(t("orgCreated"));
    await finish();
  }

  async function handleOAuth(provider: OAuthProvider) {
    dispatch({ type: "LOADING", loading: true });
    const { error } = await authClient.signIn.social({
      provider,
      callbackURL: `${window.location.origin}/${locale}/login`,
    });
    if (error) fail(error.message ?? t("errorGeneric"));
  }

  async function handleSignOut() {
    await authClient.signOut();
    window.location.href = `/${locale}/login`;
  }

  // ── Render ────────────────────────────────────────────────────────
  const titles: Record<AuthStep, string> = {
    checking: t("loginTitle"),
    login: t("loginTitle"),
    details: t("inviteTitle"),
    otp: pending === "otp-login" ? t("otpLoginTitle") : t("verifyTitle"),
    onboarding: t("onboardingTitle"),
    blocked: t("blockedTitle"),
    done: t("welcomeBack"),
  };
  const subtitles: Partial<Record<AuthStep, string>> = {
    login: t("loginSubtitle"),
    details: t("inviteSubtitle"),
    otp: pending === "otp-login" ? t("otpLoginSubtitle") : undefined,
    onboarding: t("onboardingSubtitle"),
    blocked: t("blockedNoStore"),
  };

  return (
    <div className="w-full">
      <div className="mb-6">
        <p className="text-primary mb-1.5 text-xs font-bold tracking-wider uppercase">
          {t("eyebrow")}
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight">
          {titles[state.step]}
        </h1>
        {subtitles[state.step] && (
          <p className="text-muted-foreground mt-1.5 text-sm">
            {subtitles[state.step]}
          </p>
        )}
      </div>

      {(state.step === "checking" || state.step === "done") && (
        <div
          className="flex justify-center py-8"
          role="status"
          aria-live="polite"
        >
          <div className="border-border border-t-primary h-8 w-8 animate-spin rounded-full border-4" />
          <span className="sr-only">{t("loading")}</span>
        </div>
      )}

      {state.step === "login" && (
        <LoginStep
          initialEmail={state.email}
          loading={state.loading}
          fieldErrors={state.fieldErrors}
          onSubmit={handleLogin}
          onOAuth={handleOAuth}
        />
      )}
      {state.step === "details" && (
        <DetailsStep
          mode="invited"
          email={state.email}
          initialName={oauthName}
          loading={state.loading}
          fieldErrors={state.fieldErrors}
          onSubmit={startInviteAcceptance}
          onChangeEmail={() => go("login")}
        />
      )}
      {state.step === "otp" && (
        <OtpStep
          email={state.email}
          intro={pending === "otp-login" ? t("otpLoginHint") : t("otpSent")}
          loading={state.loading}
          error={state.fieldErrors.otp}
          onSubmit={handleOtp}
          onResend={handleResend}
          onChangeEmail={() => go("login")}
        />
      )}
      {state.step === "onboarding" && (
        <DetailsStep
          mode="onboarding"
          email={state.email}
          initialName={oauthName}
          initialOrgName={orgNamePrefill}
          loading={state.loading}
          fieldErrors={state.fieldErrors}
          onSubmit={handleOnboarding}
          onChangeEmail={handleSignOut}
        />
      )}
      {state.step === "blocked" && (
        <div className="text-center">
          <button
            type="button"
            onClick={handleSignOut}
            className="text-primary text-sm font-medium hover:underline"
          >
            {t("signOut")}
          </button>
        </div>
      )}
    </div>
  );
}
