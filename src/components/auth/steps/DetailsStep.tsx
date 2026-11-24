"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { Field } from "../Field";
import { EmailChip } from "./EmailChip";
import type { FieldErrors } from "../useAuthFlow";

/**
 * - invited:    admin-created account setting its password → name, password, consents
 * - onboarding: any new account (Google / OTP / password) after email
 *               verification → name, org, phone, consents
 */
export type DetailsMode = "invited" | "onboarding";

export interface DetailsValues {
  name: string;
  orgName: string;
  phone: string;
  password: string;
  consent: boolean;
  termsAccepted: boolean;
}

interface DetailsStepProps {
  mode: DetailsMode;
  email: string;
  initialName?: string;
  /** Onboarding mode: existing organisation name to complete. */
  initialOrgName?: string;
  /** Invited mode: the workspace the invitee is joining. */
  invitedTo?: { orgName?: string | null; role?: string };
  loading: boolean;
  fieldErrors: FieldErrors;
  onSubmit: (values: DetailsValues) => void;
  onChangeEmail: () => void;
}

const MIN_PASSWORD = 8;
const MIN_PHONE_DIGITS = 10;

export function DetailsStep({
  mode,
  email,
  initialName = "",
  initialOrgName = "",
  invitedTo,
  loading,
  fieldErrors,
  onSubmit,
  onChangeEmail,
}: DetailsStepProps) {
  const t = useTranslations("Auth");
  const askOrg = mode !== "invited";
  const askPassword = mode !== "onboarding";
  const [values, setValues] = useState<DetailsValues>({
    name: initialName,
    orgName: initialOrgName,
    phone: "",
    password: "",
    consent: false,
    termsAccepted: false,
  });
  const [localErrors, setLocalErrors] = useState<FieldErrors>({});

  const errors = { ...localErrors, ...fieldErrors };

  function update<K extends keyof DetailsValues>(
    key: K,
    value: DetailsValues[K],
  ) {
    setValues((v) => ({ ...v, [key]: value }));
    // Clear that field's message as the user fixes it.
    setLocalErrors(({ [key]: _omit, ...rest }) => rest);
  }

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!values.name.trim()) next.name = t("nameRequired");
    if (askOrg && !values.orgName.trim()) next.orgName = t("orgNameRequired");
    if (askOrg && values.phone.replace(/\D/g, "").length < MIN_PHONE_DIGITS)
      next.phone = t("phoneInvalid");
    if (askPassword && values.password.length < MIN_PASSWORD)
      next.password = t("passwordHint");
    if (!values.consent) next.consent = t("consentRequired");
    if (!values.termsAccepted) next.termsAccepted = t("termsRequired");
    return next;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next = validate();
    setLocalErrors(next);
    if (Object.keys(next).length > 0) return;
    onSubmit(values);
  }

  const submitLabel = loading ? t("saving") : t("continue");

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <EmailChip
        email={email}
        disabled={loading || mode === "onboarding"}
        onChange={onChangeEmail}
      />

      {mode === "invited" && (
        <p className="bg-accent text-accent-foreground rounded-lg px-3 py-2 text-sm">
          {invitedTo?.orgName
            ? t("invitedTo", { org: invitedTo.orgName })
            : t("invitedGeneric")}
        </p>
      )}

      <Field
        id="name"
        label={t("yourName")}
        autoComplete="name"
        value={values.name}
        onChange={(e) => update("name", e.target.value)}
        disabled={loading}
        error={errors.name}
        autoFocus
      />

      {askOrg && (
        <>
          <Field
            id="orgName"
            label={t("orgName")}
            autoComplete="organization"
            placeholder="Acme Technologies"
            value={values.orgName}
            onChange={(e) => update("orgName", e.target.value)}
            disabled={loading}
            error={errors.orgName}
          />
          <Field
            id="phone"
            label={t("phone")}
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder="+91 98765 43210"
            value={values.phone}
            onChange={(e) => update("phone", e.target.value)}
            disabled={loading}
            error={errors.phone}
          />
        </>
      )}

      {askPassword && (
        <Field
          id="new-password"
          label={t("password")}
          type="password"
          autoComplete="new-password"
          value={values.password}
          onChange={(e) => update("password", e.target.value)}
          disabled={loading}
          error={errors.password}
          hint={t("passwordHint")}
        />
      )}

      <Checkbox
        id="consent"
        checked={values.consent}
        disabled={loading}
        error={errors.consent}
        onChange={(v) => update("consent", v)}
      >
        {t("consent")}{" "}
        <Link
          href="/privacy"
          className="text-primary underline"
          target="_blank"
        >
          {t("privacyNotice")}
        </Link>
        .
      </Checkbox>
      <Checkbox
        id="terms"
        checked={values.termsAccepted}
        disabled={loading}
        error={errors.termsAccepted}
        onChange={(v) => update("termsAccepted", v)}
      >
        {t("terms")}{" "}
        <Link href="/terms" className="text-primary underline" target="_blank">
          {t("termsLink")}
        </Link>
        .
      </Checkbox>

      <Button type="submit" disabled={loading} className="w-full">
        {submitLabel}
      </Button>
    </form>
  );
}

function Checkbox({
  id,
  checked,
  disabled,
  error,
  onChange,
  children,
}: {
  id: string;
  checked: boolean;
  disabled: boolean;
  error?: string;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="flex items-start gap-2.5 text-xs leading-relaxed"
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          className="accent-primary mt-0.5 h-4 w-4 shrink-0"
        />
        <span>{children}</span>
      </label>
      {error && (
        <p role="alert" className="text-danger mt-1 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
