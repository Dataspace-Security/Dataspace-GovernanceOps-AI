"use client";

import { useTranslations } from "next-intl";

/** Shows the email the flow is working with, plus a "change" link back to step 1. */
export function EmailChip({
  email,
  disabled,
  onChange,
}: {
  email: string;
  disabled: boolean;
  onChange: () => void;
}) {
  const t = useTranslations("Auth");
  return (
    <div className="bg-surface-muted flex items-center justify-between rounded-lg px-3 py-2 text-sm">
      <span className="truncate font-medium">{email}</span>
      <button
        type="button"
        onClick={onChange}
        disabled={disabled}
        className="text-primary ml-3 shrink-0 text-xs font-medium hover:underline disabled:opacity-50"
      >
        {t("changeEmail")}
      </button>
    </div>
  );
}
