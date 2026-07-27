import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  Award,
  Users,
  ShieldCheck,
  Check,
  ArrowRight,
  FileText,
  Quote,
  Sparkles,
  Lock,
  BarChart3,
  CalendarClock,
  ScrollText,
  Landmark,
} from "lucide-react";
import { Badge, Button, Card, Eyebrow, Section } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return <HomeContent />;
}

/* Browser-chrome frame around real product screenshots — the screenshots are
   captured from the live app (scripts/capture-marketing.mjs), not mockups. */
function BrowserFrame({
  src,
  alt,
  url,
  priority = false,
  className,
}: {
  src: string;
  alt: string;
  url: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <figure
      className={cn(
        "border-border bg-card shadow-lift overflow-hidden rounded-xl border",
        className,
      )}
    >
      <div className="border-border bg-surface-muted flex items-center gap-2 border-b px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className="bg-card text-muted-foreground border-border mx-auto flex items-center gap-1.5 rounded-md border px-3 py-0.5 text-[11px]">
          <Lock className="h-2.5 w-2.5" aria-hidden />
          {url}
        </span>
      </div>
      <Image
        src={src}
        alt={alt}
        width={1440}
        height={900}
        priority={priority}
        className="block w-full"
      />
    </figure>
  );
}

function HomeContent() {
  const t = useTranslations("Home");

  const features = [
    { icon: Sparkles, title: t("feature1Title"), body: t("feature1Body") },
    { icon: CheckCircle2, title: t("feature2Title"), body: t("feature2Body") },
    { icon: Award, title: t("feature3Title"), body: t("feature3Body") },
    { icon: Users, title: t("feature4Title"), body: t("feature4Body") },
  ];
  const steps = [t("how1"), t("how2"), t("how3")];

  return (
    <>
      {/* ── Hero: centered claim over a real product shot ── */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="from-accent/60 pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] bg-gradient-to-b to-transparent"
        />
        <div className="layout-container flex flex-col items-center pt-14 pb-10 text-center sm:pt-20">
          <h2 className="text-primary text-2xl font-extrabold tracking-tight sm:text-3xl">
            Dataspace GovernanceOps AI
          </h2>
          <Eyebrow className="mt-3">{t("heroEyebrow")}</Eyebrow>
          <h1 className="mt-4 max-w-3xl text-4xl leading-[1.08] font-extrabold tracking-tight sm:text-6xl">
            {t("heroTitle")}
          </h1>
          <p className="text-muted-foreground mt-6 max-w-2xl text-lg leading-relaxed">
            {t("heroSubtitle")}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/signup" size="lg">
              {t("ctaPrimary")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button href="/contact" size="lg" variant="secondary">
              {t("ctaSecondary")}
            </Button>
          </div>
          <ul className="text-muted-foreground mt-7 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
            {[t("trust1"), t("trust2"), t("trust3")].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="text-success h-4 w-4" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* The money shot — real Mission Control dashboard */}
        <div className="layout-container pb-14 sm:pb-20">
          <div className="relative mx-auto max-w-5xl">
            <div
              aria-hidden
              className="bg-primary/15 absolute -inset-6 -z-10 rounded-[2.5rem] blur-3xl"
            />
            <BrowserFrame
              src="/marketing/shot-dpdp-dashboard.png"
              alt="GovernanceOps Mission Control dashboard — trust score, priorities and AI insights"
              url="app.governanceops.ai/dashboard"
              priority
            />
            <p className="text-text-tertiary mt-3 text-center text-xs">
              {t("screenshotHint")}
            </p>
          </div>
        </div>

        {/* Alignment strip */}
        <div className="border-border bg-surface-muted border-y">
          <div className="layout-container text-muted-foreground flex items-center justify-center gap-2 py-3 text-center text-sm">
            <FileText
              className="text-primary h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            {t("alignment")}
          </div>
        </div>
      </section>

      {/* ── Stats ────────────────────────────────────── */}
      <Section>
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            { v: t("stat1"), l: t("stat1Label") },
            { v: t("stat2"), l: t("stat2Label") },
            { v: t("stat3"), l: t("stat3Label") },
          ].map((s) => (
            <div key={s.l} className="text-center">
              <p className="text-primary text-4xl font-extrabold tracking-tight">
                {s.v}
              </p>
              <p className="text-muted-foreground mt-1 text-sm">{s.l}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* ── Products: DPDP + SEBI ────────────────────── */}
      <Section muted>
        <div className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">{t("productsEyebrow")}</Eyebrow>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t("productsTitle")}
          </h2>
          <p className="text-muted-foreground mt-4 text-lg leading-relaxed">
            {t("productsSubtitle")}
          </p>
        </div>

        {/* DPDP product */}
        <div
          id="dpdp"
          className="mt-16 grid scroll-mt-24 items-center gap-10 lg:grid-cols-2"
        >
          <div>
            <div className="flex items-center gap-3">
              <span className="bg-primary/10 text-primary grid h-11 w-11 place-items-center rounded-xl">
                <ShieldCheck className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <Badge variant="neutral">Product 01</Badge>
              </div>
            </div>
            <h3 className="mt-4 text-2xl font-extrabold tracking-tight">
              DPDP Act 2023 Compliance Suite
            </h3>
            <p className="text-muted-foreground mt-3 leading-relaxed">
              India&apos;s Digital Personal Data Protection Act, end to end —
              from a structured 250-question assessment to the operational
              registers a Data Fiduciary must run every day.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Structured assessment with readiness scoring and an AI-refined action plan",
                "RoPA, DPIA, consent ledger, processor DPAs and breach-incident registers",
                "Data-principal request (DPR) portal with statutory SLA clocks",
                "Continuous monitoring, evidence hub and one-click audit pack",
              ].map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="text-success mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden
                  />
                  {f}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button href="/signup">
                Start DPDP assessment <ArrowRight className="h-4 w-4" />
              </Button>
              <Button href="/features" variant="outline">
                See all features
              </Button>
            </div>
          </div>
          <BrowserFrame
            src="/marketing/shot-governance.png"
            alt="DPDP governance hub — DPR, incidents, consent, DPIA and monitoring consoles"
            url="app.governanceops.ai/governance"
          />
        </div>

        {/* SEBI product (screenshot left on desktop for rhythm) */}
        <div
          id="sebi"
          className="mt-20 grid scroll-mt-24 items-center gap-10 lg:grid-cols-2"
        >
          <BrowserFrame
            src="/marketing/shot-sebi-workspace.png"
            alt="SEBI CSCRF workspace — Cyber Capability Index, maturity band and function readiness"
            url="app.governanceops.ai/sebi"
            className="order-last lg:order-first"
          />
          <div>
            <div className="flex items-center gap-3">
              <span className="bg-primary/10 text-primary grid h-11 w-11 place-items-center rounded-xl">
                <Landmark className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <Badge variant="neutral">Product 02</Badge>
              </div>
            </div>
            <h3 className="mt-4 text-2xl font-extrabold tracking-tight">
              SEBI CSCRF Compliance Suite
            </h3>
            <p className="text-muted-foreground mt-3 leading-relaxed">
              SEBI&apos;s Cyber Security &amp; Cyber Resilience Framework for
              regulated entities — graded to your RE category, with the
              Annexure-K Cyber Capability Index computed from real measured
              values.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "RE-category scoping per the official exemption matrix (MII to self-certification)",
                "CCI workbook with all 23 weighted parameters and maturity bands",
                "VAPT, cyber-audit, exception and SBOM registers with statutory timelines",
                "Compliance calendar with escalations, board reports and MD/CEO declarations",
              ].map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="text-success mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden
                  />
                  {f}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button href="/signup">
                Start SEBI CSCRF <ArrowRight className="h-4 w-4" />
              </Button>
              <Button href="/pricing" variant="outline">
                View pricing
              </Button>
            </div>
          </div>
        </div>

        {/* Shared-platform strip */}
        <div className="border-border bg-card mt-16 grid gap-6 rounded-2xl border p-8 sm:grid-cols-3">
          {[
            {
              icon: BarChart3,
              title: "One workspace",
              body: "Both products share evidence, approvals, notifications and the audit pack.",
            },
            {
              icon: CalendarClock,
              title: "Statutory calendars",
              body: "Filing cadences and deadlines derived from the regulations — with escalation.",
            },
            {
              icon: ScrollText,
              title: "Audit-ready output",
              body: "Executive, board and auditor packs in PDF, Excel and ZIP — in one click.",
            },
          ].map((s) => (
            <div key={s.title} className="flex items-start gap-3">
              <span className="bg-accent text-primary grid h-10 w-10 shrink-0 place-items-center rounded-lg">
                <s.icon className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="font-semibold">{s.title}</p>
                <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
                  {s.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* ── Features ─────────────────────────────────── */}
      <Section>
        <h2 className="mb-12 text-center text-3xl font-extrabold tracking-tight">
          {t("featuresTitle")}
        </h2>
        <div className="layout-grid">
          {features.map((f) => (
            <Card key={f.title} hover>
              <div className="bg-accent text-primary grid h-11 w-11 place-items-center rounded-xl">
                <f.icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
              <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                {f.body}
              </p>
            </Card>
          ))}
        </div>
      </Section>

      {/* ── How it works ─────────────────────────────── */}
      <Section muted>
        <h2 className="mb-12 text-center text-3xl font-extrabold tracking-tight">
          {t("howTitle")}
        </h2>
        <ol className="mx-auto grid max-w-4xl gap-8 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s} className="text-center">
              <div className="bg-primary text-primary-foreground mx-auto grid h-12 w-12 place-items-center rounded-full text-lg font-extrabold">
                {i + 1}
              </div>
              <p className="mt-4 font-semibold">{s}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* ── Pricing teaser ───────────────────────────── */}
      <Section>
        <Card className="mx-auto max-w-2xl text-center" padded>
          <Eyebrow className="justify-center">SaaS subscription</Eyebrow>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight">
            {t("pricingTeaserTitle")}
          </h2>
          <p className="text-muted-foreground mt-3">{t("pricingTeaserBody")}</p>
          <div className="mt-6">
            <Button href="/pricing" size="lg">
              {t("pricingTeaserCta")}
            </Button>
          </div>
        </Card>
      </Section>

      {/* ── Testimonials ─────────────────────────────── */}
      <Section muted>
        <h2 className="mb-12 text-center text-3xl font-extrabold tracking-tight">
          {t("testimonialsTitle")}
        </h2>
        <div className="layout-grid">
          {[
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
          ].map((q) => (
            <Card key={q.name}>
              <Quote className="text-primary/40 h-7 w-7" aria-hidden="true" />
              <p className="mt-3 text-sm leading-relaxed">{q.quote}</p>
              <div className="border-border mt-4 border-t pt-4">
                <p className="text-sm font-semibold">{q.name}</p>
                <p className="text-muted-foreground text-xs">{q.org}</p>
              </div>
            </Card>
          ))}
        </div>
      </Section>

      {/* ── FAQ ──────────────────────────────────────── */}
      <Section>
        <div className="mx-auto max-w-2xl">
          <h2 className="mb-10 text-center text-3xl font-extrabold tracking-tight">
            {t("faqTitle")}
          </h2>
          <FAQ />
        </div>
      </Section>

      {/* ── CTA band ─────────────────────────────────── */}
      <section className="bg-primary text-primary-foreground">
        <div className="layout-container flex flex-col items-center gap-6 py-16 text-center">
          <h2 className="max-w-2xl text-3xl font-extrabold tracking-tight">
            {t("ctaTitle")}
          </h2>
          <p className="text-primary-foreground/85 max-w-xl">{t("ctaBody")}</p>
          <Link
            href="/signup"
            className="rounded-btn bg-card text-primary shadow-card hover:bg-surface-muted inline-flex items-center gap-2 px-7 py-3 text-base font-semibold transition"
          >
            {t("ctaButton")} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
}

function FAQ() {
  const items = [
    {
      q: "Is this legal advice?",
      a: "No. It is a compliance management platform based on the DPDP Act, 2023 and the 2025 Draft Rules — not legal advice.",
    },
    {
      q: "Which frameworks do you support?",
      a: "DPDP Act 2023 and SEBI CSCRF — each a standalone product with its own structured assessment, controls and reporting.",
    },
    {
      q: "Is the platform available in Hindi?",
      a: "Yes. The platform supports English and Hindi.",
    },
    {
      q: "Do you offer team / company plans?",
      a: "Yes. Plans include seats you can assign to your team, with subscription billing and audit-ready reporting.",
    },
  ];
  return (
    <div className="divide-border rounded-card border-border bg-card divide-y overflow-hidden border">
      {items.map((it) => (
        <details key={it.q} className="group px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
            {it.q}
            <ArrowRight className="text-muted-foreground h-4 w-4 shrink-0 transition group-open:rotate-90" />
          </summary>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            {it.a}
          </p>
        </details>
      ))}
    </div>
  );
}
