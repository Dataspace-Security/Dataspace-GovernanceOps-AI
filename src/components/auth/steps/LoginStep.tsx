"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { KeyRound, MailCheck } from "lucide-react";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Field } from "../Field";
import { OAuthButtons, type OAuthProvider } from "./OAuthButtons";
import type { FieldErrors } from "../useAuthFlow";

/** How an existing account proves itself: typed password or emailed one-time code. */
export type LoginMethod = "password" | "otp";

export interface LoginSubmit {
  email: string;
  method: LoginMethod;
  /** Only present for the password method. */
  password?: string;
}

interface LoginStepProps {
  initialEmail: string;
  initialMethod?: LoginMethod;
  loading: boolean;
  fieldErrors: FieldErrors;
  onSubmit: (input: LoginSubmit) => void;
  onOAuth: (provider: OAuthProvider) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginStep({
  initialEmail,
  initialMethod = "password",
  loading,
  fieldErrors,
  onSubmit,
  onOAuth,
}: LoginStepProps) {
  const t = useTranslations("Auth");
  const [method, setMethod] = useState<LoginMethod>(initialMethod);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [localErrors, setLocalErrors] = useState<FieldErrors>({});

  const errors = { ...localErrors, ...fieldErrors };

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    const next: FieldErrors = {};
    if (!EMAIL_RE.test(value)) next.email = t("invalidEmail");
    if (method === "password" && !password)
      next.password = t("passwordRequired");
    setLocalErrors(next);
    if (Object.keys(next).length > 0) return;
    onSubmit({
      email: value,
      method,
      password: method === "password" ? password : undefined,
    });
  }

  return (
    <>
      <OAuthButtons disabled={loading} onSelect={onOAuth} />

      <Divider label={t("or")} />

      <MethodTabs method={method} disabled={loading} onChange={setMethod} />

      <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
        <Field
          id="email"
          label={t("email")}
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setLocalErrors(({ email: _omit, ...rest }) => rest);
          }}
          disabled={loading}
          error={errors.email}
          autoFocus
          required
        />

        {method === "password" ? (
          <>
            <Field
              id="password"
              label={t("password")}
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setLocalErrors(({ password: _omit, ...rest }) => rest);
              }}
              disabled={loading}
              error={errors.password}
              required
            />
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? t("loggingIn") : t("logIn")}
            </Button>
            <p className="text-center text-sm">
              <Link
                href="/forgot-password"
                className="text-primary font-medium hover:underline"
              >
                {t("forgotPassword")}
              </Link>
            </p>
          </>
        ) : (
          <>
            <p className="bg-accent text-accent-foreground flex items-center gap-2 rounded-lg px-3 py-2 text-xs">
              <MailCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t("otpHint")}
            </p>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? t("checking") : t("sendOtp")}
            </Button>
          </>
        )}
      </form>

      <p className="text-muted-foreground mt-6 border-t pt-4 text-center text-xs">
        {t("newUserHint")}{" "}
        <span className="text-primary font-medium">
          {t("newUserHintAction")}
        </span>
      </p>
    </>
  );
}

function Divider({ label }: { label: string }) {
  return (
    <div className="relative my-5">
      <div className="absolute inset-0 flex items-center">
        <div className="border-border w-full border-t" />
      </div>
      <div className="relative flex justify-center text-xs">
        <span className="bg-card text-muted-foreground rounded-full border px-3 py-0.5 uppercase">
          {label}
        </span>
      </div>
    </div>
  );
}

function MethodTabs({
  method,
  disabled,
  onChange,
}: {
  method: LoginMethod;
  disabled: boolean;
  onChange: (m: LoginMethod) => void;
}) {
  const t = useTranslations("Auth");
  const tabs: { key: LoginMethod; label: string; Icon: typeof KeyRound }[] = [
    { key: "password", label: t("passwordTab"), Icon: KeyRound },
    { key: "otp", label: t("otpTab"), Icon: MailCheck },
  ];
  return (
    <div
      role="tablist"
      aria-label={t("loginMethod")}
      className="grid grid-cols-2 gap-2"
    >
      {tabs.map(({ key, label, Icon }) => {
        const active = method === key;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={disabled}
            onClick={() => onChange(key)}
            className={cn(
              "flex h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition disabled:opacity-50",
              active
                ? "border-primary bg-accent text-primary"
                : "border-border bg-card text-muted-foreground hover:bg-surface-muted",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
