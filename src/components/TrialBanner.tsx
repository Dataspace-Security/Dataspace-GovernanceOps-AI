"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname, Link } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";

interface TrialBannerProps {
  /** Days remaining on trial. Null = no trial / not showing. */
  daysRemaining: number | null;
  /** Whether to show the banner (false = expired, hide). */
  show: boolean;
  /** Current plan key from subscription. */
  planKey?: string;
}

export function TrialBanner({ daysRemaining, show, planKey }: TrialBannerProps) {
  const [mounted, setMounted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pathname = usePathname();
  const t = useTranslations("Billing");

  useEffect(() => {
    setMounted(true);
  }, []);

  // Hide on auth pages
  if (!mounted) return null;
  if (pathname?.includes("/login") || pathname?.includes("/signup")) return null;

  const isFree = planKey === "free" || planKey === undefined;

  async function handleStartTrial() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/start-trial", {
        method: "POST",
        credentials: "include",
        headers: csrfHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Could not start trial");
      }
      // Hard reload so the layout re-fetches the subscription and shows the
      // countdown banner instead of the "Start a trial" CTA.
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start trial.");
      setBusy(false);
    }
  }

  // Non-trial (Free) — show "have access" CTA
  if (!show || daysRemaining === null || daysRemaining <= 0) {
    if (isFree) {
      return (
        <div className="bg-primary/10 border-primary/30 w-full border-b">
          <div className="mx-auto max-w-7xl px-4 py-2 flex items-center justify-between text-sm">
            <span>
              <strong>Professional plan:</strong>{" "}
              Start a <strong>15-day free trial</strong> — no credit card required.
              {error && (
                <span className="ml-2 text-destructive">— {error}</span>
              )}
            </span>
            <button
              type="button"
              onClick={handleStartTrial}
              disabled={busy}
              className="text-primary font-medium hover:no-underline underline disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy ? "Starting…" : "Start trial"}
            </button>
          </div>
        </div>
      );
    }
    return null;
  }

  // Active trial — countdown
  const urgency =
    daysRemaining <= 3
      ? "bg-destructive/10 border-destructive/30 text-destructive"
      : daysRemaining <= 7
        ? "bg-warning-bg border-warning/40 text-warning-foreground"
        : "bg-primary/10 border-primary/30 text-primary";

  return (
    <div className={`w-full border-b ${urgency}`}>
      <div className="mx-auto max-w-7xl px-4 py-2 flex items-center justify-between text-sm">
        <span>
          <strong>{t("freeTrial")}:</strong>{" "}
          {t("daysRemaining", { count: daysRemaining })} —{" "}
          <Link
            href="/billing"
            className="underline font-medium hover:no-underline"
          >
            {t("upgradeNow")}
          </Link>{" "}
          {t("bannerKeepAccess")}
        </span>
      </div>
    </div>
  );
}
