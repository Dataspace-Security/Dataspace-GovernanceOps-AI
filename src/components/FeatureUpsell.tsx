import { Lock, ArrowRight } from "lucide-react";
import { Button, Card, Section } from "@/components/ui";

const PLAN_LABEL: Record<string, string> = {
  starter: "Starter",
  professional: "Professional",
  enterprise: "Enterprise",
  consultant: "Consultant",
};

/** Locked-feature upsell shown when the org's plan doesn't include a module.
 *  Non-admin members see a read-only notice; admins see the upgrade CTA. */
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
  return (
    <Section>
      <Card className="mx-auto max-w-xl text-center">
        <span className="bg-accent text-primary mx-auto grid h-14 w-14 place-items-center rounded-2xl">
          <Lock className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-3">{description}</p>
        <p className="text-primary mt-4 text-sm font-semibold">
          Available on the {PLAN_LABEL[upgradeTo] ?? upgradeTo} plan
        </p>
        {isAdmin && (
          <Button href="/billing" className="mt-6">
            Upgrade plan <ArrowRight className="h-4 w-4" />
          </Button>
        )}
      </Card>
    </Section>
  );
}
