"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Check, CreditCard, ChevronDown } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { formatPrice, cn } from "@/lib/utils";
import type { PlanFeatures } from "@/lib/billing";
import { csrfHeaders } from "@/lib/csrf";
import type { PaymentProviderKey } from "@/lib/payments";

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
type ProviderInfo = {
  key: PaymentProviderKey;
  label: string;
  enabled: boolean;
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
  providers,
  activeProvider,
}: {
  current: CurrentVM | null;
  plans: PlanVM[];
  providers: ProviderInfo[];
  activeProvider: PaymentProviderKey;
}) {
  const router = useRouter();
  const [cycle, setCycle] = useState<"monthly" | "annual">(
    (current?.billingCycle as "monthly" | "annual") ?? "monthly",
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [provider, setProvider] = useState<PaymentProviderKey>(activeProvider);

  // Lock provider to an enabled one if the saved one became unavailable.
  useEffect(() => {
    const enabled = providers.filter((p) => p.enabled);
    if (enabled.length === 0) return;
    if (!enabled.some((p) => p.key === provider)) {
      setProvider(enabled[0].key);
    }
  }, [providers, provider]);

  async function choose(planKey: string) {
    setBusy(planKey);
    try {
      const res = await fetch("/api/billing/subscribe", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ planKey, billingCycle: cycle, provider }),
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

      // Branch on provider.
      if (data.provider === "razorpay") {
        const loaded = await loadScript(
          "razorpay-sdk",
          "https://checkout.razorpay.com/v1/checkout.js",
        );
        if (!loaded || !window.Razorpay) {
          throw new Error("Failed to load Razorpay SDK");
        }
        const rzp = new window.Razorpay({
          key: data.checkoutData?.key ?? "",
          amount: data.amount,
          currency: data.currency ?? "INR",
          name: "DPDP Academy",
          description: `${data.planKey} · ${data.billingCycle}`,
          order_id: data.orderId,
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
        return;
      }

      if (data.provider === "cashfree") {
        const loaded = await loadScript(
          "cashfree-sdk",
          "https://sdk.cashfree.com/js/v3/cashfree.js",
        );
        if (!loaded || !window.Cashfree) {
          throw new Error("Failed to load Cashfree SDK");
        }
        const mode =
          process.env.NEXT_PUBLIC_CASHFREE_MODE === "production"
            ? "production"
            : "sandbox";
        const cf = window.Cashfree({ mode });
        const paymentSessionId = (data.checkoutData?.paymentSessionId ??
          "") as string;
        if (!paymentSessionId) {
          throw new Error("Cashfree: missing paymentSessionId");
        }
        cf.checkout({
          paymentSessionId,
          returnUrl: `${window.location.origin}/billing?order_id=${data.orderId}`,
          redirectTarget: "_self",
        });
        return;
      }

      toast.error(`Provider "${data.provider}" is not yet supported on the client.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change plan.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-8 space-y-8">
      {/* Current plan */}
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

      {/* Provider selector — only show when more than one provider is enabled */}
      {providers.filter((p) => p.enabled).length > 1 && (
        <div className="flex items-center justify-center gap-3">
          <span className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
            <CreditCard className="h-4 w-4" />
            Pay with
          </span>
          <div className="relative">
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as PaymentProviderKey)}
              className="border-border bg-card text-foreground appearance-none rounded-lg border px-4 py-2 pr-9 text-sm font-semibold shadow-sm focus:outline-none"
            >
              {providers
                .filter((p) => p.enabled)
                .map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
            </select>
            <ChevronDown className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2" />
          </div>
        </div>
      )}

      {/* Plan grid */}
      <div className="grid gap-5 lg:grid-cols-3 xl:grid-cols-5">
        {plans.map((p) => {
          const price = cycle === "annual" ? p.priceAnnual : p.priceMonthly;
          const isCurrent = current?.key === p.key;
          const custom = price === 0 && p.key !== "free";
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
                {isCurrent && <Badge variant="default">Current</Badge>}
              </div>
              <p className="mt-2 text-2xl font-extrabold">
                {p.key === "free"
                  ? "Free"
                  : custom
                    ? "Custom"
                    : formatPrice(price)}
                {!custom && p.key !== "free" && (
                  <span className="text-muted-foreground text-sm font-normal">
                    /{cycle === "annual" ? "yr" : "mo"}
                  </span>
                )}
              </p>
              <ul className="mt-4 flex-1 space-y-1.5 text-sm">
                {featureList(p.features).map((feat) => (
                  <li key={feat} className="flex items-center gap-1.5">
                    <Check className="text-success h-4 w-4 shrink-0" /> {feat}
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
                    : custom
                      ? "Contact sales"
                      : p.key === "free"
                        ? "Downgrade to Free"
                        : "Choose plan"}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}