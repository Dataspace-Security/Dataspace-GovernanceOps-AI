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
      <div className="absolute top-0 right-0 -z-10 h-[300px] w-[300px] sm:h-[500px] sm:w-[500px] rounded-full bg-primary/5 blur-[80px] sm:blur-[120px] pointer-events-none" />

      <div className="layout-container relative z-10">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <span className="text-primary inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[10px] sm:text-xs font-bold tracking-widest uppercase">
              FAQ
            </span>
            <h2 className="mt-4 sm:mt-6 text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight bg-gradient-to-br from-foreground to-foreground/70 bg-clip-text text-transparent pb-2">
              {t("faqTitle")}
            </h2>
          </div>
        </Reveal>

        <div className="mx-auto mt-10 sm:mt-16 max-w-3xl space-y-3 sm:space-y-4">
          {faqs.map((faq, i) => (
            <Reveal key={i} delay={100 * (i + 1)}>
              <details
                className="group relative rounded-xl sm:rounded-2xl border border-border/50 bg-card/40 backdrop-blur-md shadow-sm transition-all duration-300 hover:bg-card/60 hover:shadow-md overflow-hidden [&_summary::-webkit-details-marker]:hidden"
              >
                <summary className="flex cursor-pointer items-center justify-between gap-3 sm:gap-4 p-4 sm:p-5 md:p-6 text-base sm:text-lg font-semibold tracking-tight text-foreground/90 transition-colors hover:text-primary outline-none">
                  {faq.q}
                  <span className="relative flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform duration-300 group-open:rotate-45 group-hover:bg-primary/20 group-hover:scale-110">
                    <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </span>
                </summary>
                <div className="px-4 sm:px-5 md:px-6 pb-4 sm:pb-5 md:pb-6 text-muted-foreground leading-relaxed">
                  <p className="border-t border-border/50 pt-3 sm:pt-4 text-sm sm:text-base">{faq.a}</p>
                </div>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
