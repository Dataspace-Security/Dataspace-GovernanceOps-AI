"use client";

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { PlanFeatures } from "@/lib/billing";

export type TierVM = {
  key: string;
  name: string;
  /** Paise (INR × 100); 0 = sales-led custom pricing. */
  priceMonthly: number;
  priceAnnual: number;
  seatLimit: number;
  description: string;
  features: PlanFeatures;
};

const rupees = (paise: number) =>
  `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;

/** Marketing labels for each feature flag, in display order. */
function featureLabels(t: TierVM): string[] {
  const f = t.features;
  const out: string[] = [];
  if (f.frameworks?.includes("dpdp")) out.push("DPDP Act 2023 suite included");
  if (f.assessments === "unlimited") out.push("Unlimited assessments");
  if (f.reports?.includes("pdf")) out.push("PDF and Excel reports");
  if (f.ai) out.push("AI compliance consultant");
  if (f.governance) out.push("Governance registers and workflows");
  if (f.frameworkAddOns) out.push("Framework add-ons (SEBI CSCRF, ISO 27001)");
  if (f.approvals || f.monitoring || f.dpoCopilot)
    out.push("Approvals, monitoring and DPO copilot");
  if (f.sso) out.push("SSO and role-based access control");
  if (f.branding) out.push("Custom branding");
  return out;
}

/**
 * Plan cards with a monthly / annual toggle. Each card lists only what it
 * adds over the plan before it ("Everything in Starter, plus:"), derived
 * from the plan's real feature flags.
 */
export function PricingTiers({
  tiers,
  isLoggedIn,
}: {
  tiers: TierVM[];
  isLoggedIn: boolean;
}) {
  const [annual, setAnnual] = useState(false);

  return (
    <div>
      <div className="sp-cycle" role="group" aria-label="Billing cycle">
        <button
          type="button"
          aria-pressed={!annual}
          className={annual ? "sp-seg__btn" : "sp-seg__btn on"}
          onClick={() => setAnnual(false)}
        >
          Monthly
        </button>
        <button
          type="button"
          aria-pressed={annual}
          className={annual ? "sp-seg__btn on" : "sp-seg__btn"}
          onClick={() => setAnnual(true)}
        >
          Annual <span className="sp-save">2 months free</span>
        </button>
      </div>

      <div className="sp-plans">
        {tiers.map((t, i) => {
          const custom = t.priceMonthly <= 0;
          const featured = t.key === "professional";
          const prev = i > 0 ? tiers[i - 1] : null;
          const prevLabels = prev ? new Set(featureLabels(prev)) : null;
          const added = featureLabels(t).filter((l) => !prevLabels?.has(l));
          const seats = `Up to ${t.seatLimit.toLocaleString("en-IN")} seats`;
          const href = custom
            ? "/contact"
            : isLoggedIn
              ? "/billing"
              : "/signup";
          const cta = custom ? "Talk to Sales" : `Choose ${t.name}`;

          return (
            <article
              key={t.key}
              className={featured ? "sp-plan sp-plan--featured" : "sp-plan"}
            >
              {featured && <span className="sp-plan__flag">Recommended</span>}
              <p className="sp-plan__no">
                Plan {String(i + 1).padStart(2, "0")}
              </p>
              <h2>{t.name}</h2>
              <p className="sp-plan__desc">{t.description}</p>

              <p className="sp-plan__price">
                {custom ? (
                  <b>Custom</b>
                ) : (
                  <>
                    <b>{rupees(annual ? t.priceAnnual : t.priceMonthly)}</b>
                    <span>/ {annual ? "year" : "month"}</span>
                  </>
                )}
              </p>
              <p className="sp-plan__bill">
                {custom
                  ? "Annual agreement · talk to sales"
                  : annual
                    ? "Two months free vs monthly"
                    : `Billed monthly · or ${rupees(t.priceAnnual)} per year`}
              </p>

              <Link
                className={featured ? "btn btn--primary" : "btn btn--outline"}
                href={href}
              >
                {cta}
                <ArrowRight className="arrow" size={15} aria-hidden="true" />
              </Link>

              {prev && (
                <p className="sp-plan__plus">
                  Everything in {prev.name}, plus:
                </p>
              )}
              <ul className="sp-ticks">
                {[...added, seats].map((l) => (
                  <li key={l} className="sp-tick">
                    <Check size={15} color="var(--ok)" aria-hidden="true" />
                    <span>{l}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
      <p className="sp-note sp-note--center">Prices in Indian rupees.</p>
    </div>
  );
}
