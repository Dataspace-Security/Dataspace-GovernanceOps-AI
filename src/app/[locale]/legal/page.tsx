import type { Metadata } from "next";
import { Card, Section } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import {
  LEGAL_NAME,
  POWERED_BY,
  PRODUCT_NAME,
  REGISTERED_ADDRESS_LINES,
  SUPPORT_EMAIL,
} from "@/lib/company";
import { FRAMEWORK_PRODUCTS, formatPriceInr } from "@/lib/framework-catalog";
import { PLAN_PRODUCTS, formatPlanPrice } from "@/lib/plan-catalog";

export const metadata: Metadata = {
  title: "Legal & Company Information",
  description: `Registered legal name, registered office address and published product catalogue for ${LEGAL_NAME}, operator of ${PRODUCT_NAME}.`,
};

/**
 * Public company-information page.
 *
 * This is the canonical URL to share with payment gateways and merchant
 * onboarding reviews: it states the registered legal name, the registered
 * office, the operating brand and the full priced product catalogue in one
 * place.
 */
export default function LegalPage() {
  return (
    <Section>
      <article className="mx-auto max-w-3xl">
        <h1 className="text-4xl font-bold">Legal &amp; Company Information</h1>
        <p className="text-muted-foreground mt-3 text-lg">
          {PRODUCT_NAME} is owned and operated by {LEGAL_NAME}.
        </p>

        <Card className="mt-8">
          <h2 className="text-xl font-semibold">Business Details</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <Detail term="Registered legal name">
              <strong className="text-foreground">{LEGAL_NAME}</strong>
            </Detail>
            <Detail term="Operating / brand name">Dataspace Security</Detail>
            <Detail term="Product">{PRODUCT_NAME}</Detail>
            <Detail term="Business type">
              Private Limited Company incorporated in India
            </Detail>
            <Detail term="Registered office">
              <address className="not-italic">
                {REGISTERED_ADDRESS_LINES.map((line) => (
                  <span className="block" key={line}>
                    {line}
                  </span>
                ))}
              </address>
            </Detail>
            <Detail term="Support">
              <a
                className="text-primary hover:underline"
                href={`mailto:${SUPPORT_EMAIL}`}
              >
                {SUPPORT_EMAIL}
              </a>
            </Detail>
          </dl>
        </Card>

        <h2 className="mt-12 text-2xl font-semibold">
          Products &amp; Services Sold
        </h2>
        <p className="text-muted-foreground mt-2 text-sm">
          {LEGAL_NAME} sells the following software-as-a-service products.
          Prices are exclusive of applicable taxes and are billed in Indian
          Rupees (INR).
        </p>

        <div className="mt-6 space-y-3">
          {FRAMEWORK_PRODUCTS.map((product, index) => (
            <ProductRow
              key={product.key}
              index={index + 1}
              name={`${product.name} Compliance Suite`}
              description={product.description}
              price={
                product.planGranted
                  ? "Included with every paid plan"
                  : formatPriceInr(product.priceInr)
              }
            />
          ))}
          {PLAN_PRODUCTS.map((plan, index) => (
            <ProductRow
              key={plan.key}
              index={FRAMEWORK_PRODUCTS.length + index + 1}
              name={`${plan.name} Plan — Platform Subscription`}
              description={plan.description}
              price={
                plan.priceMonthly > 0
                  ? `${formatPlanPrice(plan.priceMonthly)}/month · ₹${plan.priceAnnual.toLocaleString("en-IN")}/year`
                  : "Custom pricing — contact sales"
              }
            />
          ))}
        </div>

        <div className="text-muted-foreground mt-10 space-y-4 text-sm leading-relaxed">
          <p>
            For the terms governing use of the service, see our{" "}
            <Link className="text-primary hover:underline" href="/terms">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link className="text-primary hover:underline" href="/privacy">
              Privacy Policy
            </Link>
            . For pricing and plan comparison, see{" "}
            <Link className="text-primary hover:underline" href="/pricing">
              Pricing
            </Link>
            .
          </p>
          <p>{POWERED_BY}.</p>
        </div>
      </article>
    </Section>
  );
}

function Detail({
  term,
  children,
}: {
  term: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
        {term}
      </dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

function ProductRow({
  index,
  name,
  description,
  price,
}: {
  index: number;
  name: string;
  description: string;
  price: string;
}) {
  return (
    <Card className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold">
          {index}. {name}
        </p>
        <p className="text-muted-foreground mt-1 text-sm">{description}</p>
      </div>
      <p className="text-primary shrink-0 text-sm font-semibold sm:text-right">
        {price}
      </p>
    </Card>
  );
}
