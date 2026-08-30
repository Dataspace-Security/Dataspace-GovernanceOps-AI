"use client";

import {
  Sparkles,
  ShieldCheck,
  TrendingUp,
  Globe,
  CheckCircle2,
  BarChart3,
} from "lucide-react";
import {
  LandingHero,
  StatsSection,
  LandingProducts,
  PlatformFeatures,
  HowItWorks,
  TestimonialsSection,
  PricingTeaser,
  FAQSection,
  FinalCTA,
  ComplianceBadges,
  IntegrationsMarquee,
  TargetAudience,
  RoiMetrics,
  SecurityPosture,
} from "@/components/landing";
import { useTranslations } from "next-intl";

export default function HomePage() {
  const t = useTranslations("Home");

  const features = [
    { icon: Sparkles, title: t("feature1Title"), body: t("feature1Body") },
    { icon: CheckCircle2, title: t("feature2Title"), body: t("feature2Body") },
    { icon: ShieldCheck, title: t("feature3Title"), body: t("feature3Body") },
    { icon: BarChart3, title: t("feature4Title"), body: t("feature4Body") },
  ];

  const testimonials = [
    {
      quote:
        "DPDP and SEBI in one place — structured controls and evidence saved us weeks of duplicate work.",
      name: "Head of Compliance",
      org: "Fintech, Bengaluru",
    },
    {
      quote:
        "The AI consultant turned our gaps into a prioritised remediation plan our board could actually follow.",
      name: "Chief Risk Officer",
      org: "Manufacturing, Pune",
    },
    {
      quote:
        "Audit-ready reports in a click — executive, detailed and management views straight out of the platform.",
      name: "Data Protection Officer",
      org: "Healthcare, Delhi",
    },
  ];

  const faqs = [
    {
      q: "Which regulations does GovernanceOps support?",
      a: "DPDP Act 2023, SEBI CSCRF, ISO 27001, and we're adding frameworks every quarter. Each framework comes with pre-built controls, evidence templates and statutory calendars.",
    },
    {
      q: "How does the AI consultant work?",
      a: "Upload your current policies or answer a structured assessment. The AI maps gaps to specific controls, suggests remediation actions with priority, and generates draft responses for your team to review.",
    },
    {
      q: "Can I export reports for auditors?",
      a: "Yes. One-click export to PDF, Excel and ZIP — executive summary, detailed control matrices, evidence bundles, and management representation letters.",
    },
    {
      q: "Is my data secure?",
      a: "We are SOC 2 Type II compliant, use AES-256 encryption at rest, TLS 1.3 in transit, and never train AI models on your data. All data remains in your designated region.",
    },
  ];

  return (
    <main className="bg-background relative flex min-h-screen flex-col overflow-hidden">
      {/* Ambient Premium Background Layer */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
        <div
          className="absolute inset-0 opacity-[0.02] mix-blend-overlay"
          style={{
            backgroundImage:
              "url('https://grainy-gradients.vercel.app/noise.svg')",
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.015]"
          style={{
            backgroundImage:
              "radial-gradient(circle at center, var(--primary) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
        {/* Soft glowing accent orbs fixed in the background */}
        <div className="from-primary/5 to-accent/5 absolute top-[-10%] left-[-10%] h-[50vw] w-[50vw] rounded-full bg-gradient-to-br blur-[120px]" />
        <div className="from-primary/5 to-accent/5 absolute right-[-10%] bottom-[-10%] h-[40vw] w-[40vw] rounded-full bg-gradient-to-tl blur-[120px]" />
      </div>

      <div className="relative z-10">
        <LandingHero
          eyebrow={t("heroEyebrow")}
          title={t("heroTitle")}
          subtitle={t("heroSubtitle")}
          ctaPrimary={t("ctaPrimary")}
          ctaSecondary={t("ctaSecondary")}
          trust={[t("trust1"), t("trust2"), t("trust3")]}
          screenshot={{
            src: "/marketing/shot-dpdp-dashboard.png",
            alt: "GovernanceOps Mission Control dashboard",
            url: "app.governanceops.ai/dashboard",
          }}
        />
        <StatsSection
          stats={[
            { end: 4, suffix: "+", label: t("stat1Label"), icon: ShieldCheck },
            {
              end: 250,
              suffix: "cr",
              label: t("stat2Label"),
              icon: TrendingUp,
            },
            { end: 2, suffix: "", label: t("stat3Label"), icon: Globe },
          ]}
        />
        {/* Core feature deep dives */}
        <IntegrationsMarquee />
        <TargetAudience />
        <div className="relative">
          <div className="bg-primary/5 absolute inset-0 z-0 origin-top-left -skew-y-2 transform"></div>
          <div className="relative z-10 py-12">
            <LandingProducts />
          </div>
        </div>
        <PlatformFeatures
          eyebrow={t("featuresEyebrow")}
          title={t("featuresTitle")}
          subtitle={t("featuresSubtitle")}
          features={features}
        />
        <HowItWorks />
        <ComplianceBadges />
        <RoiMetrics />
        <SecurityPosture />
        <TestimonialsSection items={testimonials} />
        <PricingTeaser />
        <FAQSection items={faqs} />
        <FinalCTA />
      </div>
    </main>
  );
}
