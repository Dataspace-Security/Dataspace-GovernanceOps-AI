import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { Card, Section } from "@/components/ui";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  const t = useTranslations("About");
  return (
    <Section>
      <div className="mx-auto max-w-2xl">
        <h1 className="text-4xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground mt-4 text-lg">{t("intro")}</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed">
          {[1, 2, 3].map((n) => (
            <section key={n}>
              <h2 className="mb-2 text-xl font-semibold">{t(`h${n}`)}</h2>
              <p className="text-muted-foreground">{t(`p${n}`)}</p>
            </section>
          ))}
        </div>

        <Card className="border-warning/40 mt-8">
          <p className="text-sm">{t("disclaimer")}</p>
        </Card>
      </div>
    </Section>
  );
}
