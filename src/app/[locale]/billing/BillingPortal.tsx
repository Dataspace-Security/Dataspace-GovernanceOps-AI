"use client";

import { useState, useEffect, useRef } from "react";
import toast from "react-hot-toast";
import {
  Check,
  Shield,
  Headphones,
  CircleCheck,
  Phone,
  Download,
  Loader2,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { formatPrice, cn } from "@/lib/utils";
import type { PlanFeatures } from "@/lib/billing";
import {
  classifyPlanChange,
  classifyPlanSelection,
  normalizeBillingCycle,
} from "@/lib/billing-plan-change";
import { formatTrialEndDate } from "@/lib/trial";
import { csrfHeaders } from "@/lib/csrf";
import { triggerCashfreeSubscriptionCheckout } from "@/lib/payments/cashfree-checkout";
import { PaymentHistory } from "./PaymentHistory";

type PlanVM = {
  key: string;
  name: string;
  priceMonthly: number;
  priceAnnual: number;
  seatLimit: number;
  features: PlanFeatures;
};

type CurrentVM = {
  key: string;
  name: string;
  status: string;
  billingCycle: string | null;
  seatLimit: number;
  seats: number;
  currentPeriodEnd: string | null;
  features: PlanFeatures;
  pendingPlanKey?: string | null;
  pendingPlanName?: string | null;
  provider?: string | null;
  cashfreeAutopay?: boolean;
  cashfreeSubscriptionId?: string | null;
  /** Short reference of the live Cashfree mandate, for the payment-method row. */
  mandateRef?: string | null;
  /** Next Autopay debit while the mandate is live. */
  nextRenewal?: { at: string; amountPaise: number } | null;
  /** A paid plan that ended without a renewal (effective plan is Free). */
  lapsed?: { planKey: string; planName: string; endedAt: string } | null;
};

type TrialInfoVM = {
  isTrialing: boolean;
  daysRemaining: number | null;
  expired: boolean;
  endsAt?: string | null;
};

type InvoiceRow = {
  id: string;
  invoiceNumber: string;
  status: string;
  amountPaise: number;
  periodStart: string | null;
  periodEnd: string | null;
  paidAt: string | null;
  createdAt: string;
  planName: string;
};

function featureList(f: PlanFeatures): string[] {
  const out: string[] = [];
  out.push(
    f.assessments === "unlimited"
      ? "Unlimited assessments"
      : `${f.assessments ?? 1} assessment${(f.assessments ?? 1) === 1 ? "" : "s"}`,
  );
  if (f.ai) out.push("AI Copilot");
  if (f.governance) out.push("Governance modules");
  if (f.frameworkAddOns) out.push("Framework add-ons");
  if (f.approvals) out.push("Approval workflows");
  if (f.sso) out.push("SSO");
  if (f.branding) out.push("Custom branding");
  if (f.whiteLabel) out.push("White-label");
  if (f.multiClient) out.push("Multi-client workspace");
  if (Array.isArray(f.reports) && !f.reports.includes("watermarked"))
    out.push("PDF + Excel reports");
  return out;
}

function CornerRibbon({ label }: { label: string }) {
  return (
    <div
      className="bg-primary text-primary-foreground pointer-events-none absolute top-5 -right-10 z-10 w-36 rotate-45 py-1 text-center text-[10px] font-bold tracking-wider shadow-sm"
      aria-hidden
    >
      {label}
    </div>
  );
}

export function BillingPortal({
  current,
  plans,
  trialInfo,
  invoices = [],
}: {
  current: CurrentVM | null;
  plans: PlanVM[];
  trialInfo?: TrialInfoVM;
  invoices?: InvoiceRow[];
}) {
  const router = useRouter();
  const plansRef = useRef<HTMLDivElement>(null);
  const [cycle, setCycle] = useState<"monthly" | "annual">(
    () => normalizeBillingCycle(current?.billingCycle) ?? "monthly",
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  // Phone number dialog state for Cashfree checkout
  const [showPhoneDialog, setShowPhoneDialog] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");
  const [pendingPlanKey, setPendingPlanKey] = useState<string | null>(null);
  const [reauthorize, setReauthorize] = useState(false);
  const [reconciling, setReconciling] = useState(false);

  const searchParams = useSearchParams();

  // After Cashfree redirects back, confirm the native subscription server-side.
  const paymentReturnHandled = useRef(false);
  useEffect(() => {
    const cfStatus =
      searchParams.get("cf_status") || searchParams.get("payment_status");
    const subscriptionId = searchParams.get("subscription_id");
    if (!cfStatus || paymentReturnHandled.current) return;
    paymentReturnHandled.current = true;

    let cancelled = false;
    setReconciling(true);

    const upper = cfStatus.toUpperCase();
    const successStatuses = ["SUCCESS", "PAID", "SUCCESSFUL", "CAPTURED"];

    (async () => {
      try {
        if (
          subscriptionId &&
          (successStatuses.includes(upper) || upper === "SUBSCRIPTION")
        ) {
          let activated = false;
          let deferredStart: string | null = null;
          let lastPending: {
            awaitingBankApproval?: boolean;
            subscriptionStatus?: string;
          } | null = null;
          for (let attempt = 0; attempt < 5; attempt += 1) {
            if (cancelled) return;
            const res = await fetch("/api/billing/confirm-subscription", {
              method: "POST",
              credentials: "include",
              headers: {
                "content-type": "application/json",
                ...csrfHeaders(),
              },
              body: JSON.stringify({ subscriptionId }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.ok) {
              activated = true;
              deferredStart = data.deferred
                ? (data.startsAt as string | null)
                : null;
              break;
            }
            if (res.ok && data.pending) {
              lastPending = data;
              await new Promise((r) => setTimeout(r, 1200));
              continue;
            }
            // Hard failure — stop retrying
            if (!res.ok && res.status !== 502) break;
            await new Promise((r) => setTimeout(r, 1200));
          }
          if (cancelled) return;
          if (activated) {
            if (deferredStart) {
              const when = formatTrialEndDate(deferredStart);
              toast.success(
                when
                  ? `Plan purchased — starts after your free trial ends (${when}).`
                  : "Plan purchased — starts after your free trial ends.",
              );
            } else {
              toast.success("Payment successful — plan purchased.");
            }
          } else if (lastPending?.awaitingBankApproval) {
            toast(
              "Autopay mandate submitted. Waiting for bank approval — plan activates automatically once Cashfree confirms.",
              { icon: "⏳", duration: 6000 },
            );
          } else {
            toast.error(
              "Payment received but plan activation is still pending. Refresh in a moment.",
            );
          }
        } else if (["FAILED", "FAILURE", "EXPIRED"].includes(upper)) {
          toast.error("Payment failed. No charges were made.");
        } else if (
          ["CANCELLED", "USER_DROPPED", "CANCELLED_BY_USER"].includes(upper)
        ) {
          toast("Payment cancelled.", { icon: "⚠️" });
        }
      } finally {
        if (!cancelled) {
          router.replace("/billing");
          router.refresh();
          setReconciling(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams, router]);

  // If a Cashfree Autopay mandate is pending bank approval, keep checking until
  // Cashfree reports ACTIVE and then activate the pending plan.
  useEffect(() => {
    const subscriptionId = current?.cashfreeSubscriptionId;
    const pendingPaid =
      !!current?.pendingPlanKey && current.pendingPlanKey !== "free";
    if (!subscriptionId || !pendingPaid || current.key !== "free") return;

    let cancelled = false;
    let tries = 0;
    const tick = async () => {
      if (cancelled || tries >= 20) return;
      tries += 1;
      try {
        const res = await fetch("/api/billing/confirm-subscription", {
          method: "POST",
          credentials: "include",
          headers: {
            "content-type": "application/json",
            ...csrfHeaders(),
          },
          body: JSON.stringify({ subscriptionId }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok && data.ok) {
          toast.success("Autopay approved — plan activated.");
          router.refresh();
          return;
        }
      } catch {
        // ignore transient errors while polling
      }
      if (!cancelled) window.setTimeout(tick, 8000);
    };
    const timer = window.setTimeout(tick, 2500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    current?.cashfreeSubscriptionId,
    current?.pendingPlanKey,
    current?.key,
    router,
  ]);

  async function choose(
    planKey: string,
    providedPhone?: string,
    opts?: { reauthorize?: boolean },
  ) {
    setBusy(planKey);
    try {
      // Downgrades → change API (no payment). Upgrades / purchases → subscribe.
      const selectionKind = classifyPlanSelection(
        currentPlanKey,
        isOnTrial ? null : current?.billingCycle,
        planKey,
        cycle,
      );
      if (selectionKind === "downgrade" && !opts?.reauthorize) {
        const res = await fetch("/api/billing/change", {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json", ...csrfHeaders() },
          body: JSON.stringify({ planKey }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? "Failed to schedule downgrade");
        }
        const data = await res.json().catch(() => ({}));
        const when = data.effectiveAt
          ? (formatTrialEndDate(data.effectiveAt) ??
            new Date(data.effectiveAt).toISOString().slice(0, 10))
          : isOnTrial
            ? formatTrialEndDate(trialInfo?.endsAt)
            : current?.currentPeriodEnd
              ? new Date(current.currentPeriodEnd).toLocaleDateString()
              : null;
        toast.success(
          when
            ? `Downgrade to ${planKey} scheduled — takes effect ${when}.`
            : `Downgrade to ${planKey} scheduled.`,
        );
        router.refresh();
        return;
      }

      // Upgrade or new plan — charge now (or defer until trial ends if still trialing).
      const res = await fetch("/api/billing/subscribe", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          planKey,
          billingCycle: cycle,
          provider: "cashfree",
          customerPhone: providedPhone ?? (phoneInput ? phoneInput : undefined),
          reauthorize: opts?.reauthorize ?? false,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (
          res.status === 422 &&
          (data.error?.toLowerCase().includes("phone") ||
            data.code === "PHONE_REQUIRED")
        ) {
          setPendingPlanKey(planKey);
          setShowPhoneDialog(true);
          return;
        }
        throw new Error(data.error ?? "Failed");
      }
      const data = await res.json();
      setShowPhoneDialog(false);

      if (data.devActivated || !data.subscriptionSessionId) {
        toast.success(
          data.deferred
            ? `Plan purchased — starts after your free trial ends.`
            : `Activated ${planKey} (dev mode)`,
        );
        router.refresh();
        return;
      }

      await triggerCashfreeSubscriptionCheckout({
        subscriptionSessionId: data.subscriptionSessionId,
        redirectTarget: "_self",
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change plan.");
    } finally {
      setBusy(null);
    }
  }

  const isOnTrial = Boolean(trialInfo?.isTrialing);
  // Compare against the real plan (trial Professional, etc.) — never fake "free",
  // so lower tiers always show Schedule downgrade.
  const currentPlanKey = current?.key ?? "free";
  const currentBillingCycle = isOnTrial
    ? null
    : normalizeBillingCycle(current?.billingCycle);
  const pendingIsDowngrade =
    !!current?.pendingPlanKey &&
    current.pendingPlanKey !== "free" &&
    classifyPlanChange(currentPlanKey, current.pendingPlanKey) === "downgrade";
  const pendingIsPurchase =
    !!current?.pendingPlanKey &&
    current.pendingPlanKey !== "free" &&
    !pendingIsDowngrade;

  async function cancelSubscription() {
    if (!current || current.key === "free") return;
    setShowCancelConfirm(true);
  }

  async function resumeSubscription() {
    if (!current || current.key === "free") return;
    setBusy("resume");
    try {
      const res = await fetch("/api/billing/resume", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to resume subscription");
      }
      toast.success("Subscription resumed. Your plan is now active.");
      router.refresh();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not resume subscription.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function confirmCancel() {
    setShowCancelConfirm(false);
    setBusy("cancel");
    try {
      const res = await fetch("/api/billing/cancel", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to cancel subscription");
      }
      toast.success(
        "Subscription cancelled. You have access until your current period ends.",
      );
      router.refresh();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not cancel subscription.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function changeBillingCycle(targetCycle: "monthly" | "annual") {
    if (!current || current.key === "free") return;
    if (targetCycle === currentBillingCycle) return;

    setBusy("cycle");
    try {
      const res = await fetch("/api/billing/subscribe", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          planKey: current.key,
          billingCycle: targetCycle,
          provider: "cashfree",
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to change billing cycle");
      }
      toast.success(`Switched to ${targetCycle} billing.`);
      router.refresh();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not change billing cycle.",
      );
    } finally {
      setBusy(null);
    }
  }

  function renderPlanCard(plan: PlanVM) {
    const price = cycle === "annual" ? plan.priceAnnual : plan.priceMonthly;
    const selectionKind = classifyPlanSelection(
      currentPlanKey,
      isOnTrial ? null : current?.billingCycle,
      plan.key,
      cycle,
    );
    const isSubscribedPlan =
      !!current && current.key === plan.key && current.key !== "free";
    const isPaidCurrent = isSubscribedPlan && !isOnTrial;
    const isSamePlanOtherCycle =
      !isOnTrial && selectionKind === "same-plan-other-cycle";
    const isDowngrade = selectionKind === "downgrade";
    const isUpgrade = selectionKind === "upgrade";
    const isSameTier = selectionKind === "current";
    const requiresSalesContact = price === 0;
    const features = featureList(plan.features);
    const isTrialPlan =
      isOnTrial && current?.key === plan.key && current?.status === "trialing";
    const isDeferredPurchase =
      isOnTrial && pendingIsPurchase && current?.pendingPlanKey === plan.key;

    const ctaLabel = isPaidCurrent
      ? "Current plan"
      : isDeferredPurchase
        ? "Starts after free trial"
        : isDowngrade
          ? "Schedule downgrade"
          : isSamePlanOtherCycle
            ? `Active (${currentBillingCycle})`
            : requiresSalesContact
              ? "Contact sales"
              : isOnTrial && (isSameTier || isUpgrade)
                ? "Purchase plan"
                : isUpgrade
                  ? "Upgrade plan"
                  : "Choose plan";

    const canPurchase =
      !isPaidCurrent &&
      !isDeferredPurchase &&
      !isSamePlanOtherCycle &&
      !requiresSalesContact &&
      !isDowngrade;
    const canContactSales = requiresSalesContact && isUpgrade;
    const isBlocked =
      isPaidCurrent || isSamePlanOtherCycle || isDeferredPurchase;

    return (
      <Card
        key={plan.key}
        padded
        className={cn(
          "relative flex flex-col overflow-hidden transition-shadow",
          isPaidCurrent || isTrialPlan || isDeferredPurchase
            ? "border-primary shadow-card ring-primary/20 ring-1"
            : isSamePlanOtherCycle
              ? "border-primary/40 ring-primary/10 ring-1"
              : isDowngrade
                ? "border-border opacity-75"
                : "border-border hover:shadow-card",
        )}
      >
        {isPaidCurrent && <CornerRibbon label="CURRENT" />}
        {isTrialPlan && <CornerRibbon label="TRIAL" />}
        <div className="flex items-start justify-between gap-2 pr-8">
          <h3 className="text-lg font-bold">{plan.name}</h3>
          <div className="flex shrink-0 flex-col items-end gap-1">
            {isDeferredPurchase ? (
              <Badge
                variant="neutral"
                className="max-w-[9.5rem] text-center text-[10px] leading-tight"
              >
                Purchased · after trial
              </Badge>
            ) : isTrialPlan ? (
              <Badge variant="neutral" className="shrink-0">
                Free trial
              </Badge>
            ) : null}
            {isDowngrade &&
              current?.pendingPlanKey === plan.key &&
              pendingIsDowngrade && (
                <Badge variant="neutral" className="shrink-0">
                  Downgrade scheduled
                </Badge>
              )}
            {isPaidCurrent && (
              <Badge variant="neutral" className="shrink-0">
                Active
              </Badge>
            )}
            {isSamePlanOtherCycle && currentBillingCycle && (
              <Badge variant="neutral" className="shrink-0 capitalize">
                Billed {currentBillingCycle}
              </Badge>
            )}
          </div>
        </div>
        <p className="mt-3 text-3xl font-extrabold tracking-tight">
          {requiresSalesContact ? (
            "Contact sales"
          ) : (
            <>
              {formatPrice(price)}
              <span className="text-muted-foreground ml-1 text-base font-normal">
                /{cycle === "annual" ? "yr" : "mo"}
              </span>
            </>
          )}
        </p>
        <ul className="mt-5 flex-1 space-y-2 text-sm">
          {features.map((feat) => (
            <li key={feat} className="flex items-start gap-2">
              <Check className="text-success mt-0.5 h-4 w-4 shrink-0" />
              <span>{feat}</span>
            </li>
          ))}
        </ul>
        <Button
          onClick={() => {
            if (isSamePlanOtherCycle) {
              changeBillingCycle(cycle);
              return;
            }
            if (isDowngrade) {
              choose(plan.key);
              return;
            }
            if (canContactSales) {
              window.location.href =
                "mailto:sales@dataspace.security?subject=Enterprise%20plan%20enquiry";
              return;
            }
            if (canPurchase) {
              setPendingPlanKey(plan.key);
              setShowPhoneDialog(true);
            }
          }}
          disabled={isBlocked || (busy !== null && busy !== plan.key)}
          variant={isDowngrade ? "outline" : "secondary"}
          className="mt-6 w-full"
        >
          {busy === plan.key ? "Working…" : ctaLabel}
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Billing</h1>
          <p className="text-muted-foreground mt-2">
            Manage your subscription, plan and seats. Paid plans use Cashfree
            Autopay for automatic renewals.
          </p>
        </div>
      </div>

      {reconciling && (
        <div className="rounded-card border-primary/30 bg-primary/10 flex items-center gap-2 border px-4 py-3 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Confirming your payment and activating your plan…
        </div>
      )}

      {/* Authoritative effective plan — always visible for free, trial and paid. */}
      {current && (
        <Card className="border-primary/30 bg-primary/5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="bg-primary/10 text-primary grid h-11 w-11 shrink-0 place-items-center rounded-xl">
                <Shield className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                  Current plan
                </p>
                <h2 className="mt-0.5 text-xl font-bold">{current.name}</h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  {isOnTrial
                    ? `${trialInfo?.daysRemaining ?? 0} day${trialInfo?.daysRemaining === 1 ? "" : "s"} left in your free trial`
                    : current.key === "free"
                      ? "Your organization is currently on the Free plan"
                      : current.status === "canceled"
                        ? `Access continues until ${current.currentPeriodEnd ?? "the billing period ends"}`
                        : `${current.billingCycle ? `${current.billingCycle[0].toUpperCase()}${current.billingCycle.slice(1)} billing` : "Paid subscription"}${current.currentPeriodEnd ? ` · Renews ${current.currentPeriodEnd}` : ""}`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {current.pendingPlanName && (
                <Badge variant="neutral">Next: {current.pendingPlanName}</Badge>
              )}
              {current.cashfreeAutopay && current.key !== "free" && (
                <Badge variant="success">Cashfree Autopay On</Badge>
              )}
              <Badge
                variant={
                  current.status === "past_due"
                    ? "danger"
                    : current.status === "canceled"
                      ? "warning"
                      : current.key === "free"
                        ? "neutral"
                        : "success"
                }
                className="capitalize"
              >
                {isOnTrial
                  ? "Trial"
                  : current.status === "past_due"
                    ? "Payment failed"
                    : current.status === "canceled"
                      ? pendingIsDowngrade
                        ? "Downgrade scheduled"
                        : "Cancellation scheduled"
                      : current.key === "free"
                        ? current.lapsed
                          ? "Plan ended"
                          : "Free"
                        : "Active"}
              </Badge>
            </div>
          </div>
          <div className="border-border mt-4 grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-5">
            <div>
              <p className="text-muted-foreground text-xs">Billing cycle</p>
              <p className="mt-0.5 text-sm font-semibold capitalize">
                {isOnTrial ? "Trial" : (current.billingCycle ?? "None")}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Seats used</p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums">
                {current.seats} of {current.seatLimit}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">
                {isOnTrial ? "Trial ends" : "Period ends"}
              </p>
              <p className="mt-0.5 text-sm font-semibold">
                {isOnTrial
                  ? (formatTrialEndDate(trialInfo?.endsAt) ?? "—")
                  : current.currentPeriodEnd
                    ? new Date(current.currentPeriodEnd).toLocaleDateString()
                    : "—"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Next charge</p>
              <p className="mt-0.5 text-sm font-semibold">
                {current.nextRenewal && current.status === "active"
                  ? `${formatPrice(current.nextRenewal.amountPaise)} on ${new Date(current.nextRenewal.at).toLocaleDateString()}`
                  : current.status === "canceled"
                    ? "None — Autopay stopped"
                    : current.status === "past_due"
                      ? "Retrying failed payment"
                      : "—"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Payment method</p>
              <p className="mt-0.5 text-sm font-semibold">
                {current.mandateRef
                  ? `Cashfree Autopay · …${current.mandateRef}`
                  : current.key === "free"
                    ? "None"
                    : "Manual / complimentary"}
              </p>
              {current.mandateRef &&
                current.status === "active" &&
                !isOnTrial && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => {
                      setPendingPlanKey(current.key);
                      setReauthorize(true);
                      setShowPhoneDialog(true);
                    }}
                    className="text-primary mt-1 text-xs font-medium underline-offset-2 hover:underline disabled:opacity-50"
                  >
                    Update payment method
                  </button>
                )}
            </div>
          </div>
        </Card>
      )}

      {/* Renewal failed — keep access during grace, ask for a new mandate */}
      {current?.status === "past_due" && (
        <div className="rounded-card border-danger/30 bg-danger/10 flex flex-wrap items-center justify-between gap-3 border px-4 py-3 text-sm">
          <div>
            <strong>Your renewal payment failed.</strong>
            <p className="mt-0.5 opacity-90">
              Cashfree could not collect the {current.name} renewal. Access
              continues for a few days — set up a new Autopay mandate to keep
              your plan.
            </p>
          </div>
          <Button
            size="sm"
            disabled={busy !== null}
            onClick={() => {
              setPendingPlanKey(current.key);
              setReauthorize(true);
              setShowPhoneDialog(true);
            }}
          >
            Update payment method
          </Button>
        </div>
      )}

      {/* Paid plan ended without a renewal */}
      {current?.lapsed && (
        <div className="rounded-card flex flex-wrap items-center justify-between gap-3 border border-amber-500/30 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/20 dark:text-amber-100">
          <div>
            <strong>
              Your {current.lapsed.planName} plan ended on{" "}
              {new Date(current.lapsed.endedAt).toLocaleDateString()}.
            </strong>
            <p className="mt-0.5 opacity-90">
              {current.pendingPlanName
                ? `You scheduled a move to ${current.pendingPlanName}. Set up payment for it below to continue.`
                : "You are on the Free plan. Choose a plan below to restore full access."}
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              plansRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              })
            }
          >
            Choose a plan
          </Button>
        </div>
      )}

      {current?.key === "free" &&
        !trialInfo?.isTrialing &&
        !trialInfo?.expired && (
          <div className="rounded-card border-primary/30 bg-primary/10 flex flex-wrap items-center justify-between gap-3 border p-4 text-sm">
            <div>
              <strong>7-day free trial</strong>
              <p className="text-muted-foreground mt-0.5">
                Try Professional for 7 days — no credit card required. Start
                anytime from here or the top banner.
              </p>
            </div>
            <Button
              type="button"
              disabled={busy !== null}
              onClick={async () => {
                setBusy("start-trial");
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
                  toast.success("7-day Professional trial started.");
                  router.refresh();
                  window.location.reload();
                } catch (e) {
                  toast.error(
                    e instanceof Error ? e.message : "Could not start trial.",
                  );
                } finally {
                  setBusy(null);
                }
              }}
            >
              {busy === "start-trial" ? "Starting…" : "Start free trial"}
            </Button>
          </div>
        )}

      {trialInfo?.isTrialing &&
        trialInfo.daysRemaining !== null &&
        trialInfo.daysRemaining > 0 && (
          <div className="rounded-card border-primary/30 bg-primary/10 border p-4 text-sm">
            <strong>Free trial:</strong> {trialInfo.daysRemaining} of 7 day
            {trialInfo.daysRemaining === 1 ? "" : "s"} remaining
            {formatTrialEndDate(trialInfo.endsAt)
              ? ` · Ends ${formatTrialEndDate(trialInfo.endsAt)}`
              : ""}
            . Purchase any plan below — paid access starts when the trial ends.
          </div>
        )}

      {/* Paid plan purchased during trial — starts after trialEndsAt */}
      {isOnTrial && pendingIsPurchase && current?.pendingPlanName && (
        <div className="rounded-card border-primary/40 bg-primary/5 border px-4 py-3 text-sm">
          <strong>{current.pendingPlanName} purchased</strong>
          <p className="text-muted-foreground mt-0.5">
            Your paid plan starts after the free trial ends
            {formatTrialEndDate(trialInfo?.endsAt)
              ? ` (${formatTrialEndDate(trialInfo?.endsAt)})`
              : ""}
            . You keep trial access until then.
          </p>
        </div>
      )}

      {!isOnTrial &&
        current?.pendingPlanKey &&
        current.pendingPlanKey !== "free" &&
        current.key === "free" &&
        current.cashfreeSubscriptionId && (
          <div className="rounded-card border-amber-500/30 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/20 dark:text-amber-100">
            <strong>Autopay mandate pending bank approval</strong>
            <p className="mt-0.5 opacity-90">
              Cashfree has your {current.pendingPlanName ?? "paid"} mandate, but
              the bank has not approved it yet. This page will activate the plan
              automatically once Cashfree status becomes ACTIVE.
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              disabled={busy === "confirm-autopay"}
              onClick={async () => {
                setBusy("confirm-autopay");
                try {
                  const res = await fetch("/api/billing/confirm-subscription", {
                    method: "POST",
                    credentials: "include",
                    headers: {
                      "content-type": "application/json",
                      ...csrfHeaders(),
                    },
                    body: JSON.stringify({
                      subscriptionId: current.cashfreeSubscriptionId,
                    }),
                  });
                  const data = await res.json().catch(() => ({}));
                  if (res.ok && data.ok) {
                    toast.success("Plan activated.");
                    router.refresh();
                  } else if (data.awaitingBankApproval) {
                    toast("Still waiting for bank approval.", { icon: "⏳" });
                  } else {
                    toast.error(
                      data.error ?? "Still pending — try again soon.",
                    );
                  }
                } catch {
                  toast.error("Could not check Autopay status.");
                } finally {
                  setBusy(null);
                }
              }}
            >
              {busy === "confirm-autopay"
                ? "Checking…"
                : "Check Autopay status"}
            </Button>
          </div>
        )}

      {trialInfo?.expired && (
        <div className="rounded-card border-destructive/30 bg-destructive/10 text-destructive border p-4 text-sm">
          <strong>Your free trial has ended.</strong> You are on the Free plan.
          Purchase a plan below to restore full access
          {formatTrialEndDate(trialInfo.endsAt)
            ? ` (trial ended ${formatTrialEndDate(trialInfo.endsAt)})`
            : ""}
          .
        </div>
      )}

      {/* Pending downgrade (paid period end, or after trial) */}
      {current?.pendingPlanKey &&
        current?.pendingPlanName &&
        current.key !== "free" &&
        pendingIsDowngrade && (
          <div className="rounded-card border border-amber-500/30 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950/20 dark:text-amber-200">
            <span className="font-medium">
              Downgrade to {current.pendingPlanName} scheduled
            </span>
            {current.status === "canceled"
              ? " — Autopay for your current plan stops; it "
              : " — "}
            {"takes effect on "}
            {isOnTrial && trialInfo?.endsAt
              ? (formatTrialEndDate(trialInfo.endsAt) ?? "trial end")
              : current.currentPeriodEnd
                ? new Date(current.currentPeriodEnd).toLocaleDateString()
                : "your next billing date"}
            {". "}
            <button
              type="button"
              onClick={async () => {
                try {
                  setBusy("cancel-downgrade");
                  const res = await fetch("/api/billing/change", {
                    method: "DELETE",
                    credentials: "include",
                    headers: {
                      "content-type": "application/json",
                      ...csrfHeaders(),
                    },
                  });
                  if (!res.ok) {
                    const data = await res.json().catch(() => ({}));
                    throw new Error(data.error ?? "Could not cancel downgrade");
                  }
                  toast.success(
                    "Downgrade cancelled — your current plan continues.",
                  );
                  router.refresh();
                } catch (e) {
                  toast.error(
                    e instanceof Error
                      ? e.message
                      : "Could not cancel downgrade.",
                  );
                } finally {
                  setBusy(null);
                }
              }}
              disabled={busy !== null}
              className="font-medium underline underline-offset-2"
            >
              {busy === "cancel-downgrade" ? "Working…" : "Keep current plan"}
            </button>
          </div>
        )}

      {/* Cancel subscription — paid plans only (not during free trial) */}
      {current &&
        current.key !== "free" &&
        !isOnTrial &&
        !pendingIsDowngrade &&
        current.status !== "past_due" && (
          <div className="rounded-card border-border border px-4 py-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="font-medium">
                  {current.status === "canceled"
                    ? "Cancellation scheduled"
                    : "Subscription management"}
                </span>
                <p className="text-muted-foreground mt-0.5">
                  {current.status === "canceled"
                    ? `Your ${current.name} plan will end on ${current.currentPeriodEnd ?? "your billing period end"}. Access continues until then.`
                    : `Cancel your ${current.name} plan at any time. Access continues until your current billing period ends.`}
                </p>
              </div>
              {current.status === "canceled" ? (
                <>
                  <Badge variant="warning" className="shrink-0">
                    Cancellation scheduled
                  </Badge>
                  <Button
                    variant="secondary"
                    onClick={resumeSubscription}
                    disabled={busy === "resume"}
                    className="shrink-0"
                  >
                    {busy === "resume" ? "Resuming…" : "Resume plan"}
                  </Button>
                </>
              ) : showCancelConfirm ? (
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={confirmCancel}
                    disabled={busy === "cancel"}
                  >
                    {busy === "cancel" ? "Cancelling…" : "Yes, cancel"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowCancelConfirm(false)}
                    disabled={busy === "cancel"}
                  >
                    Keep plan
                  </Button>
                </div>
              ) : (
                <Button
                  variant="danger"
                  onClick={cancelSubscription}
                  disabled={busy === "cancel"}
                  className="shrink-0"
                >
                  {busy === "cancel" ? "Working…" : "Cancel plan"}
                </Button>
              )}
            </div>
          </div>
        )}

      {/* Billing cycle toggle */}
      {plans.length > 0 && (
        <div className="flex flex-col items-center gap-2">
          <div className="border-border bg-card inline-flex rounded-full border p-1 text-sm font-semibold shadow-sm">
            {(["monthly", "annual"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                className={cn(
                  "rounded-full px-5 py-2 capitalize transition",
                  cycle === c
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {c === "monthly" ? "Monthly" : "Annual"}
                {c === "annual" && (
                  <span className="ml-1.5 text-xs font-normal opacity-90">
                    (2 Months Free)
                  </span>
                )}
              </button>
            ))}
          </div>
          <p className="text-muted-foreground text-center text-xs">
            Cashfree Autopay · Mandate set once, then renews automatically each
            cycle
          </p>
        </div>
      )}

      {/* Plan cards — Starter | Professional | Enterprise (server ordered). */}
      <div ref={plansRef} className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {plans.map((plan) => renderPlanCard(plan))}
      </div>

      {/* Trust badges */}
      <div className="text-muted-foreground flex flex-wrap items-center justify-center gap-8 pt-2 text-sm">
        <span className="inline-flex items-center gap-2">
          <Shield className="text-primary h-4 w-4" aria-hidden />
          Secure &amp; Reliable
        </span>
        <span className="inline-flex items-center gap-2">
          <Headphones className="text-primary h-4 w-4" aria-hidden />7 Day
          Support
        </span>
        <span className="inline-flex items-center gap-2">
          <CircleCheck className="text-primary h-4 w-4" aria-hidden />
          Cancel Anytime
        </span>
      </div>

      {/* Invoices — bottom of page, with PDF download */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <Download className="text-muted-foreground h-5 w-5" />
          <h2 className="text-lg font-bold">Invoices</h2>
        </div>
        {invoices.length === 0 ? (
          <p className="text-muted-foreground text-sm">No invoices yet.</p>
        ) : (
          <div className="border-border rounded-card overflow-x-auto border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-border border-b">
                  <th className="p-3 text-left font-semibold">Invoice #</th>
                  <th className="p-3 text-left font-semibold">Date</th>
                  <th className="p-3 text-left font-semibold">Plan</th>
                  <th className="p-3 text-left font-semibold">Period</th>
                  <th className="p-3 text-left font-semibold">Status</th>
                  <th className="p-3 text-right font-semibold">Amount</th>
                  <th className="p-3 text-center font-semibold">Download</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const statusVariant =
                    inv.status === "paid"
                      ? "success"
                      : inv.status === "issued"
                        ? "default"
                        : inv.status === "draft"
                          ? "neutral"
                          : inv.status === "void"
                            ? "danger"
                            : "neutral";
                  return (
                    <tr
                      key={inv.id}
                      className="border-border border-b last:border-0"
                    >
                      <td className="p-3 font-mono text-xs">
                        {inv.invoiceNumber}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        {inv.paidAt ?? inv.createdAt}
                      </td>
                      <td className="p-3 font-medium">{inv.planName}</td>
                      <td className="p-3 text-xs whitespace-nowrap">
                        {inv.periodStart && inv.periodEnd
                          ? `${inv.periodStart} → ${inv.periodEnd}`
                          : "—"}
                      </td>
                      <td className="p-3 capitalize">
                        <Badge variant={statusVariant}>{inv.status}</Badge>
                      </td>
                      <td className="p-3 text-right font-mono">
                        {formatPrice(inv.amountPaise)}
                      </td>
                      <td className="p-3 text-center">
                        <a
                          href={`/api/billing/invoices/${inv.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Download PDF"
                          className="border-border hover:bg-surface-muted text-foreground inline-flex h-9 w-9 items-center justify-center rounded-md border bg-transparent transition"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <PaymentHistory />

      {showPhoneDialog && (
        <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm duration-200">
          <div className="bg-card border-border w-full max-w-md space-y-4 rounded-xl border p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 text-primary shrink-0 rounded-lg p-2.5">
                <Phone className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-foreground text-base font-bold">
                  Phone Number Required
                </h3>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  Cashfree Autopay needs a valid mobile number to authorize the
                  recurring mandate and send payment SMS updates.
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <label className="text-foreground text-xs font-semibold">
                Mobile Phone Number
              </label>
              <input
                type="tel"
                placeholder="+91 98765 43210"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    phoneInput.trim() &&
                    pendingPlanKey &&
                    !busy
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
                    choose(pendingPlanKey, phoneInput.trim(), { reauthorize });
                  }
                }}
                className="border-border bg-background text-foreground focus:ring-primary/50 w-full rounded-lg border px-3.5 py-2.5 text-sm transition-all focus:ring-2 focus:outline-none"
                autoFocus
              />
              <p className="text-muted-foreground text-[11px]">
                Format: +91 9876543210 or 10-digit mobile number
              </p>
            </div>

            <div className="border-border flex items-center justify-end gap-2 border-t pt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowPhoneDialog(false);
                  setPendingPlanKey(null);
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={!phoneInput.trim() || Boolean(busy)}
                onClick={() => {
                  if (pendingPlanKey) {
                    choose(pendingPlanKey, phoneInput.trim(), { reauthorize });
                    setReauthorize(false);
                  }
                }}
              >
                Proceed to Autopay Checkout
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
