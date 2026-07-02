"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { formatPrice, cn } from "@/lib/utils";
import type { PlanFeatures } from "@/lib/billing";

type TierVM = {
  key: string;
  name: string;
  priceMonthly: number;
  priceAnnual: number;
  features: PlanFeatures;
};

function bullets(f: PlanFeatures): string[] {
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
  if (f.sso) out.push("SSO & custom branding");
  if (f.whiteLabel) out.push("White-label & multi-client");
  if (Array.isArray(f.reports) && !f.reports.includes("watermarked"))
    out.push("PDF + Excel reports");
  else out.push("Watermarked reports");
  return out;
}

export function PricingTiers({
  tiers,
  isLoggedIn,
}: {
  tiers: TierVM[];
  isLoggedIn: boolean;
}) {
  const [cycle, setCycle] = useState<"monthly" | "annual">("monthly");

  return (
    <div>
      <div className="mb-8 flex items-center justify-center">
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
                <span className="ml-1 text-xs">· 2 mo free</span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3 xl:grid-cols-5">
        {tiers.map((t) => {
          const price = cycle === "annual" ? t.priceAnnual : t.priceMonthly;
          const custom = price === 0 && t.key !== "free";
          const popular = t.key === "professional";
          return (
            <Card
              key={t.key}
              className={cn(
                "flex flex-col",
                popular && "border-primary border-2",
              )}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold">{t.name}</h3>
                {popular && <Badge variant="popular">★ Popular</Badge>}
              </div>
              <p className="mt-2 text-2xl font-extrabold">
                {t.key === "free"
                  ? "₹0"
                  : custom
                    ? "Custom"
                    : formatPrice(price)}
                {!custom && t.key !== "free" && (
                  <span className="text-muted-foreground text-sm font-normal">
                    /{cycle === "annual" ? "yr" : "mo"}
                  </span>
                )}
              </p>
              <ul className="mt-4 flex-1 space-y-1.5 text-sm">
                {bullets(t.features).map((b) => (
                  <li key={b} className="flex items-center gap-1.5">
                    <Check className="text-success h-4 w-4 shrink-0" /> {b}
                  </li>
                ))}
              </ul>
              <Button
                href={isLoggedIn ? "/billing" : "/signup"}
                variant={popular ? "primary" : "secondary"}
                className="mt-5"
              >
                {custom
                  ? "Contact sales"
                  : t.key === "free"
                    ? "Start free"
                    : isLoggedIn
                      ? "Choose plan"
                      : "Get started"}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
