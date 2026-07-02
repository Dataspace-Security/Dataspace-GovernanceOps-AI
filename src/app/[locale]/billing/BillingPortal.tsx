"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Check } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { formatPrice, cn } from "@/lib/utils";
import type { PlanFeatures } from "@/lib/billing";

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
  seatsUsed: number;
  currentPeriodEnd: string | null;
  features: PlanFeatures;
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

export function BillingPortal({
  current,
  plans,
}: {
  current: CurrentVM | null;
  plans: PlanVM[];
}) {
  const router = useRouter();
  const [cycle, setCycle] = useState<"monthly" | "annual">(
    (current?.billingCycle as "monthly" | "annual") ?? "monthly",
  );
  const [busy, setBusy] = useState<string | null>(null);

  async function choose(planKey: string) {
    setBusy(planKey);
    try {
      const res = await fetch("/api/billing/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planKey, billingCycle: cycle }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      toast.success(
        data.devActivated
          ? `Activated ${planKey} (dev mode)`
          : "Subscription started",
      );
      router.refresh();
    } catch {
      toast.error("Could not change plan.");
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
                · seats {current.seatsUsed}/{current.seatLimit}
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
