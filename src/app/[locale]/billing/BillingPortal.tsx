"use client";

import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { Check, CreditCard, ChevronDown } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { formatPrice, cn } from "@/lib/utils";
import type { PlanFeatures } from "@/lib/billing";
import type { PaymentProviderKey, PaymentProviderConfig } from "@/lib/payments";
import { getAvailableProviders, getActiveProvider } from "@/lib/payments";
import { csrfHeaders } from "@/lib/csrf";

declare global {
  interface Window {
    Razorpay?: new (opts: unknown) => {
      open(): void;
      on(event: string, cb: () => void): void;
    };
    Cashfree?: (opts: { mode: "sandbox" | "production" }) => {
      checkout: (opts: {
        paymentSessionId: string;
        returnUrl?: string;
        redirectTarget?: "_self" | "_modal" | "_blank";
      }) => void;
    };
  }
}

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
};
type TrialInfoVM = {
  isTrialing: boolean;
  daysRemaining: number | null;
  expired: boolean;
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

function loadScript(id: string, src: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    const existing = document.getElementById(id);
    if (existing) return resolve(true);
    const script = document.createElement("script");
    script.id = id;
    script.src = src;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function BillingPortal({
  current,
  plans,
  trialInfo,
  providers,
  activeProvider,
}: {
  current: CurrentVM | null;
  plans: PlanVM[];
  trialInfo?: TrialInfoVM;
  providers: Array<{ key: string; label: string; enabled: boolean }>;
  activeProvider: string;
}) {
  const router = useRouter();
  const [cycle, setCycle] = useState<"monthly" | "annual">(
    (current?.billingCycle as "monthly" | "annual") ?? "monthly",
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [trialBusy, setTrialBusy] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<string>(activeProvider);

  // Sync selectedProvider when activeProvider changes.
  useEffect(() => {
    const available = providers.filter((p) => p.enabled);
    if (available.find((p) => p.key === activeProvider)) {
      setSelectedProvider(activeProvider);
    }
  }, [activeProvider, providers]);

  const enabledProviders = providers.filter((p) => p.enabled);

  async function startTrial() {
    setTrialBusy(true);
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
      toast.success(
        data.alreadyTrialing
          ? "Trial already active."
          : "15-day Professional trial started.",
      );
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not start trial.");
    } finally {
      setTrialBusy(false);
    }
  }

  async function choose(planKey: string) {
    setBusy(planKey);
    try {
      const res = await fetch("/api/billing/subscribe", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          planKey,
          billingCycle: cycle,
          provider: selectedProvider,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed");
      }
      const data = await res.json();

      if (data.devActivated || !data.orderId) {
        toast.success(`Activated ${planKey} (dev mode)`);
        router.refresh();
        return;
      }

      const providerKey = data.provider ?? "razorpay";

      // Load the provider's checkout SDK and open the modal.
      if (providerKey === "razorpay") {
        await loadRazorpayCheckout(data);
      } else if (providerKey === "cashfree") {
        await loadCashfreeCheckout(data);
      } else if (providerKey === "phonepe") {
        await loadPhonePeCheckout(data);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change plan.");
    } finally {
      setBusy(null);
    }
  }

  async function loadRazorpayCheckout(data: {
    checkoutData: Record<string, unknown>;
    amount: number;
    currency: string;
    planKey: string;
    billingCycle: string;
    orderId: string;
  }) {
    await loadScript(
      "razorpay-sdk",
      "https://checkout.razorpay.com/v1/checkout.js",
    );

    // @ts-expect-error — Razorpay is injected by the SDK script.
    const rzp = new window.Razorpay({
      key: (data.checkoutData.key as string) ?? "",
      amount: data.amount,
      currency: data.currency ?? "INR",
      name: "DPDP Academy",
      description: `${data.planKey} · ${data.billingCycle}`,
      order_id: (data.checkoutData.order_id as string) ?? data.orderId,
      theme: { color: "#0f172a" },
      handler: () => {
        toast.success("Payment successful — activating plan…");
        router.refresh();
      },
    });
    rzp.on("payment.failed", () => {
      toast.error("Payment failed or was cancelled.");
    });
    rzp.open();
  }

  async function loadCashfreeCheckout(data: {
    checkoutData: { paymentSessionId: string };
  }) {
    await loadScript(
      "cashfree-sdk",
      "https://sdk.cashfree.com/js/v1/cashfree.js",
    );

    const cashfree = (
      window as unknown as { Cashfree: { init: (cfg: unknown) => unknown } }
    ).Cashfree;
    if (cashfree) {
      const instance = cashfree.init({
        mode: process.env.NODE_ENV === "production" ? "production" : "sandbox",
        paymentSessionId: data.checkoutData.paymentSessionId,
      });
      try {
        (instance as { redirect: () => void }).redirect();
      } catch {
        toast.error("Could not open Cashfree checkout.");
      }
    } else {
      toast.error("Cashfree SDK failed to load.");
    }
  }

  async function loadPhonePeCheckout(data: {
    checkoutData: { redirectUrl: string };
  }) {
    if (typeof window !== "undefined" && data.checkoutData.redirectUrl) {
      window.location.href = data.checkoutData.redirectUrl as string;
    }
  }

  const activePlanCount = plans.filter((p) => p.key !== "free").length;

  return (
    <div className="mt-8 space-y-8">
      {/* Payment Provider Toggle */}
      {enabledProviders.length > 1 && (
        <div className="flex items-center justify-center">
          <div className="border-border bg-card inline-flex items-center gap-1 rounded-full border p-1">
            <CreditCard className="text-muted-foreground ml-2 h-4 w-4" />
            {providers.map((p) => (
              <button
                key={p.key}
                type="button"
                disabled={!p.enabled}
                onClick={() => p.enabled && setSelectedProvider(p.key)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition",
                  selectedProvider === p.key && !p.enabled
                    ? "opacity-100"
                    : p.enabled
                      ? "text-muted-foreground hover:text-foreground"
                      : "text-muted-foreground/50 cursor-not-allowed",
                  selectedProvider === p.key
                    ? "bg-primary text-primary-foreground"
                    : "",
                )}
                title={
                  p.enabled
                    ? undefined
                    : `${p.label} is not configured`
                }
              >
                {p.label}
                {!p.enabled && (
                  <span className="ml-1 text-xs opacity-60">(off)</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Current plan notice for enterprise/other paid plans */}
      {current &&
        current.status !== "trialing" &&
        (() => {
          if (current.key === "free")
            return null;
          if (
            !["free", "starter", "professional"].includes(current.key)
          ) {
            return (
              <div className="bg-accent/50 border-border rounded-card border p-4 text-sm">
                Already on <strong>{current.name}</strong>.{" "}
                <button
                  type="button"
                  onClick={() => {
                    // future: downgrade logic
                  }}
                  className="text-primary underline"
                >
                  View available plans
                </button>
              </div>
            );
          }
          return null;
        })()}

      {/* Trial notice */}
      {trialInfo && trialInfo.isTrialing && trialInfo.daysRemaining !== null && trialInfo.daysRemaining > 0 && (
        <div className="bg-primary/10 border-primary/30 rounded-card border p-4 text-sm">
          <strong>Free trial:</strong> {trialInfo.daysRemaining} day{trialInfo.daysRemaining === 1 ? "" : "s"} remaining — choose a plan below to keep access.
        </div>
      )}
      {trialInfo && trialInfo.expired && (
        <div className="bg-destructive/10 border-destructive/30 rounded-card border p-4 text-sm text-destructive">
          <strong>Trial expired — on Free plan.</strong> Choose a plan below to unlock full access.
        </div>
      )}

      {current && (
        <Card className="border-primary/30 bg-accent/30">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                Current plan
              </p>
              <p className="mt-1 text-2xl font-extrabold">{current.name}</p>
              <p className="text-muted-foreground mt-1 text-sm capitalize">
                {current.status}
                {current.billingCycle ? ` · ${current.billingCycle}` : ""}
                {current.currentPeriodEnd
                  ? ` · renews ${current.currentPeriodEnd}`
                  : ""}{" "}
                · seats {current.seats}/{current.seatLimit}
              </p>
            </div>
            <ul className="grid gap-1 text-sm sm:grid-cols-2">
              {featureList(current.features).map((feat) => (
                <li key={feat} className="flex items-center gap-1.5">
                  <Check className="text-success h-4 w-4" /> {feat}
                </li>
              ))}
            </ul>
          </div>
        </Card>
      )}

      {/* Cycle toggle */}
      {activePlanCount > 1 && (
        <div className="flex items-center justify-center">
          <div className="border-border bg-card inline-flex rounded-full border p-1 text-sm font-semibold">
            {(["monthly", "annual"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                className={cn(
                  "rounded-full px-4 py-1.5 capitalize transition",
                  cycle === c
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground",
                )}
              >
                {c}
                {c === "annual" && (
                  <span className="ml-1 text-xs">(2 months free)</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Plan grid */}
      <div
        className={cn(
          "grid gap-5",
          activePlanCount === 3
            ? "lg:grid-cols-3"
            : "lg:grid-cols-2",
        )}
      >
        {plans
          .filter((p) => p.key !== "free")
          .map((p) => {
            const price =
              cycle === "annual" ? p.priceAnnual : p.priceMonthly;
            const isCurrent = current?.key === p.key;
            const isCustom = price === 0;
            return (
              <Card
                key={p.key}
                className={cn(
                  "flex flex-col",
                  isCurrent && "border-primary border-2",
                )}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">{p.name}</h3>
                  {isCurrent && (
                    <Badge variant="default">Current</Badge>
                  )}
                </div>
                <p className="mt-2 text-2xl font-extrabold">
                  {isCustom
                    ? "Custom"
                    : formatPrice(price)}
                  {!isCustom && (
                    <span className="text-muted-foreground text-sm font-normal">
                      /{cycle === "annual" ? "yr" : "mo"}
                    </span>
                  )}
                </p>
                <ul className="mt-4 flex-1 space-y-1.5 text-sm">
                  {featureList(p.features).map((feat) => (
                    <li key={feat} className="flex items-center gap-1.5">
                      <Check className="text-success h-4 w-4 shrink-0" />{" "}
                      {feat}
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={() => choose(p.key)}
                  disabled={isCurrent || busy !== null}
                  variant={isCurrent ? "outline" : "primary"}
                  className="mt-5"
                >
                  {isCurrent
                    ? "Current plan"
                    : busy === p.key
                      ? "Working…"
                      : isCustom
                        ? "Contact sales"
                        : "Choose plan"}
                </Button>
              </Card>
            );
          })}
      </div>

      {/* Plan comparison table */}
      <div>
        <h2 className="mb-3 text-lg font-bold">Plan comparison</h2>
        <div className="border-border bg-card overflow-x-auto rounded-card border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-border border-b">
                <th className="p-3 text-left font-semibold">Feature</th>
                {plans
                  .filter((p) => p.key !== "free")
                  .map((p) => (
                    <th key={p.key} className="p-3 text-left font-semibold">
                      {p.name}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-border border-b">
                <td className="p-3 font-medium">Assessments</td>
                {plans
                  .filter((p) => p.key !== "free")
                  .map((p) => (
                    <td key={p.key} className="p-3">
                      {p.features.assessments === "unlimited"
                        ? "Unlimited"
                        : p.features.assessments ?? 1}
                    </td>
                  ))}
              </tr>
              {[
                { key: "ai", label: "AI Copilot" },
                { key: "governance", label: "Governance modules" },
                { key: "frameworkAddOns", label: "Framework add-ons" },
                { key: "approvals", label: "Approval workflows" },
                { key: "sso", label: "SSO" },
                { key: "branding", label: "Custom branding" },
                { key: "whiteLabel", label: "White-label" },
                { key: "multiClient", label: "Multi-client" },
              ].map((row) => (
                <tr key={row.key} className="border-border border-b last:border-0">
                  <td className="p-3 font-medium">{row.label}</td>
                  {plans
                    .filter((p) => p.key !== "free")
                    .map((p) => (
                      <td key={p.key} className="p-3">
                        {p.features[row.key as keyof PlanFeatures] ? "✓" : "—"}
                      </td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}