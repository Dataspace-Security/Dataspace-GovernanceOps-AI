import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { Card, Section } from "@/components/ui";

export const metadata: Metadata = { title: "Features" };

export default function FeaturesPage() {
  const t = useTranslations("Features");
  const features = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
    icon: ["📋", "🤖", "📊", "🛡️", "🔔", "🌐", "🎨", "🔒"][n - 1],
    title: t(`f${n}Title`),
    body: t(`f${n}Body`),
  }));

  return (
    <Section>
      <div className="mx-auto mb-12 max-w-2xl text-center">
        <h1 className="text-4xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground mt-3 text-lg">{t("subtitle")}</p>
      </div>
      <div className="layout-grid">
        {features.map((f) => (
          <Card key={f.title}>
            <div className="mb-3 text-3xl" aria-hidden="true">
              {f.icon}
            </div>
            <h2 className="mb-2 text-lg font-semibold">{f.title}</h2>
            <p className="text-muted-foreground text-sm">{f.body}</p>
          </Card>
        ))}
      </div>
    </Section>
  );
}
