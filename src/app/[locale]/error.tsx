"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("Error");

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="text-center">
        <span className="bg-danger/12 text-danger grid h-16 w-16 place-items-center rounded-2xl">
          <AlertTriangle className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-2xl font-extrabold tracking-tight">
          {t("title")}
        </h1>
        <p className="text-muted-foreground mt-3 max-w-md text-sm leading-relaxed">
          {t("description")}
        </p>
        {error.digest && (
          <p className="text-text-tertiary mt-1 text-xs">
            Ref: {error.digest}
          </p>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button onClick={reset} variant="secondary">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("retry")}
          </Button>
          <Button href="/dashboard">
            <Home className="h-4 w-4" aria-hidden="true" />
            {t("home")}
          </Button>
        </div>
      </div>
    </div>
  );
}