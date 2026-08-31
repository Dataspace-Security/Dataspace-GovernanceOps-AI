"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname, Link } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";
import { TRIAL_DURATION_DAYS } from "@/lib/billing-constants";
import { formatTrialEndDate } from "@/lib/trial";

const EXPIRED_POPUP_SESSION_KEY = "govops.trialExpiredPopup.shown";

interface TrialBannerProps {
  /** Days remaining on trial. Null = no active trial countdown. */
  daysRemaining: number | null;
  /** Whether an active (non-expired) trial is in progress. */
  show: boolean;
  /** True when the trial window has ended. */
  expired?: boolean;
  /** ISO end date of the trial. */
  endsAt?: string | null;
  /** Current plan key from subscription. */
  planKey?: string;
}

export function TrialBanner({
  daysRemaining,
  show,
  expired = false,
  endsAt,
  planKey,
}: TrialBannerProps) {
  const [mounted, setMounted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showExpiredPopup, setShowExpiredPopup] = useState(false);
  const pathname = usePathname();
  const t = useTranslations("Billing");

  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Auto-open purchase popup once per browser session when the trial has ended.
  useEffect(() => {
    if (!mounted || !expired) return;
    if (pathname?.includes("/login") || pathname?.includes("/signup")) return;
    const timer = window.setTimeout(() => {
      try {
        if (sessionStorage.getItem(EXPIRED_POPUP_SESSION_KEY) === "1") return;
        sessionStorage.setItem(EXPIRED_POPUP_SESSION_KEY, "1");
        setShowExpiredPopup(true);
      } catch {
        setShowExpiredPopup(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [mounted, expired, pathname]);

  if (!mounted) return null;
  if (pathname?.includes("/login") || pathname?.includes("/signup"))
    return null;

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
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start trial.");
      setBusy(false);
    }
  }

  function dismissExpiredPopup() {
    setShowExpiredPopup(false);
  }

  const expiredPopup = showExpiredPopup ? (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trial-expired-title"
    >
      <div className="bg-card border-border shadow-lift max-w-md rounded-2xl border p-6">
        <h2
          id="trial-expired-title"
          className="text-xl font-extrabold tracking-tight"
        >
          Your free trial has ended
        </h2>
        <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
          Your {TRIAL_DURATION_DAYS}-day Professional trial is over. Choose a
          paid plan to keep assessments, governance tools, and full access.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={dismissExpiredPopup}
            className="rounded-btn border-border hover:bg-surface-muted border px-4 py-2 text-sm font-semibold"
          >
            Not now
          </button>
          <Link
            href="/billing"
            onClick={dismissExpiredPopup}
            className="rounded-btn bg-primary text-primary-foreground inline-flex items-center px-4 py-2 text-sm font-semibold hover:opacity-90"
          >
            Purchase a plan
          </Link>
        </div>
      </div>
    </div>
  ) : null;

  // Trial ended — top banner + popup
  if (expired) {
    return (
      <>
        <div className="border-destructive/30 bg-destructive/10 text-destructive w-full border-b">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
            <span>
              <strong>Free trial ended.</strong> Purchase a plan to restore full
              access.
            </span>
            <Link
              href="/billing"
              className="font-medium underline hover:no-underline"
            >
              View plans
            </Link>
          </div>
        </div>
        {expiredPopup}
      </>
    );
  }

  // Free plan, never started a trial — start CTA
  if (!show || daysRemaining === null || daysRemaining <= 0) {
    if (isFree) {
      return (
        <div className="border-primary/30 bg-primary/10 w-full border-b">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
            <span>
              <strong>Professional plan:</strong> Start a{" "}
              <strong>{TRIAL_DURATION_DAYS}-day free trial</strong> — no credit
              card required.
              {error && (
                <span className="text-destructive ml-2">— {error}</span>
              )}
            </span>
            <button
              type="button"
              onClick={handleStartTrial}
              disabled={busy}
              className="text-primary font-medium underline hover:no-underline disabled:cursor-not-allowed disabled:opacity-50"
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
    daysRemaining <= 2
      ? "border-destructive/30 bg-destructive/10 text-destructive"
      : daysRemaining <= 4
        ? "border-warning/40 bg-warning-bg text-warning-foreground"
        : "border-primary/30 bg-primary/10 text-primary";

  const endLabel = formatTrialEndDate(endsAt);

  return (
    <div className={`w-full border-b ${urgency}`}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
        <span>
          <strong>{t("freeTrial")}:</strong>{" "}
          {t("daysRemaining", { count: daysRemaining })} of{" "}
          {TRIAL_DURATION_DAYS}
          {endLabel ? ` · Ends ${endLabel}` : ""} —{" "}
          <Link
            href="/billing"
            className="font-medium underline hover:no-underline"
          >
            {t("upgradeNow")}
          </Link>{" "}
          {t("bannerKeepAccess")}
        </span>
      </div>
    </div>
  );
}
