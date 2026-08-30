"use client";

import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Reveal } from "./hooks";

type FaqItem = {
  q: string;
  a: string;
};

type FAQSectionProps = {
  items?: FaqItem[];
};

const defaultItems: FaqItem[] = [
  {
    q: "Can I export reports for auditors?",
    a: "Yes. One-click export to PDF, Excel and ZIP — executive summary, detailed control matrices, evidence bundles, and management representation letters.",
  },
  {
    q: "Is my data secure?",
    a: "We are SOC 2 Type II compliant, use AES-256 encryption at rest, TLS 1.3 in transit, and never train AI models on your data. All data remains in your designated region.",
  },
];

export function FAQSection({ items }: FAQSectionProps) {
  const t = useTranslations("Home");
  const faqs = items ?? defaultItems;

  return (
    <section className="relative py-16 sm:py-24 md:py-32">
      {/* Background glow */}
      <div className="bg-primary/5 pointer-events-none absolute top-0 right-0 -z-10 h-[300px] w-[300px] rounded-full blur-[80px] sm:h-[500px] sm:w-[500px] sm:blur-[120px]" />

      <div className="layout-container relative z-10">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <span className="text-primary border-primary/20 bg-primary/5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold tracking-widest uppercase sm:text-xs">
              FAQ
            </span>
            <h2 className="from-foreground to-foreground/70 mt-4 bg-gradient-to-br bg-clip-text pb-2 text-3xl font-extrabold tracking-tight text-transparent sm:mt-6 sm:text-4xl md:text-5xl">
              {t("faqTitle")}
            </h2>
          </div>
        </Reveal>

        <div className="mx-auto mt-10 max-w-3xl space-y-3 sm:mt-16 sm:space-y-4">
          {faqs.map((faq, i) => (
            <Reveal key={i} delay={100 * (i + 1)}>
              <details className="group border-border/50 bg-card/40 hover:bg-card/60 relative overflow-hidden rounded-xl border shadow-sm backdrop-blur-md transition-all duration-300 hover:shadow-md sm:rounded-2xl [&_summary::-webkit-details-marker]:hidden">
                <summary className="text-foreground/90 hover:text-primary flex cursor-pointer items-center justify-between gap-3 p-4 text-base font-semibold tracking-tight transition-colors outline-none sm:gap-4 sm:p-5 sm:text-lg md:p-6">
                  {faq.q}
                  <span className="bg-primary/10 text-primary group-hover:bg-primary/20 relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform duration-300 group-open:rotate-45 group-hover:scale-110 sm:h-8 sm:w-8">
                    <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </span>
                </summary>
                <div className="text-muted-foreground px-4 pb-4 leading-relaxed sm:px-5 sm:pb-5 md:px-6 md:pb-6">
                  <p className="border-border/50 border-t pt-3 text-sm sm:pt-4 sm:text-base">
                    {faq.a}
                  </p>
                </div>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
