import { Lock, ArrowRight, MessageCircle } from "lucide-react";
import { Button, Card, Section } from "@/components/ui";

const PLAN_LABEL: Record<string, string> = {
  starter: "Starter",
  professional: "Professional",
  enterprise: "Enterprise",
  consultant: "Consultant",
};

/** Locked-feature upsell shown when the org's plan doesn't include a module.
 *  - Admins (and super admins) see the upgrade CTA so they can buy the plan.
 *  - Non-admin members see a read-only "ask your admin" message — they cannot
 *    purchase on the org's behalf, so we don't tease a button they can't use. */
export function FeatureUpsell({
  title,
  description,
  upgradeTo,
  isAdmin = false,
}: {
  title: string;
  description: string;
  upgradeTo: string;
  isAdmin?: boolean;
}) {
  const planLabel = PLAN_LABEL[upgradeTo] ?? upgradeTo;
  return (
    <Section>
      <Card className="mx-auto max-w-xl text-center">
        <span className="bg-accent text-primary mx-auto grid h-14 w-14 place-items-center rounded-2xl">
          <Lock className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-3">{description}</p>
        <p className="text-primary mt-4 text-sm font-semibold">
          Available on the {planLabel} plan
        </p>
        {isAdmin ? (
          <>
            <p className="text-muted-foreground mt-2 text-sm">
              Upgrade your organisation's plan to unlock this module.
            </p>
            <Button href="/billing" className="mt-6">
              Upgrade plan <ArrowRight className="h-4 w-4" />
            </Button>
          </>
        ) : (
          <>
            <p className="text-muted-foreground mt-2 text-sm">
              Only org admins can purchase plans.
            </p>
            <p className="text-foreground mt-4 text-sm font-medium">
              Please ask your admin to purchase the {planLabel} plan.
            </p>
            <Button
              href="/contact"
              variant="secondary"
              className="mt-6"
            >
              <MessageCircle className="h-4 w-4" /> Contact your admin
            </Button>
          </>
        )}
      </Card>
    </Section>
  );
}
