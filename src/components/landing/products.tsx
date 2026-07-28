"use client";

import { ShieldCheck, Landmark, Check, ArrowRight } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { Button } from "@/components/ui";
import { Reveal, BrowserFrame, SPRING } from "./hooks";

type Pillar = { icon: React.ElementType; title: string; body: string };

function PlatformPillars({ pillars }: { pillars: Pillar[] }) {
  return (
    <Reveal delay={200}>
      <div className="border-border/50 bg-card/40 mt-20 sm:mt-32 grid gap-6 sm:gap-8 rounded-[2rem] sm:rounded-[2.5rem] border p-6 sm:p-10 backdrop-blur-2xl shadow-xl sm:grid-cols-3 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-accent/5 pointer-events-none" />
        {pillars.map((s, i) => (
          <motion.div
            key={s.title}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-10% 0px" }}
            transition={{ duration: 0.6, delay: i * 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col gap-4 sm:gap-5 relative z-10"
          >
            <span className="bg-gradient-to-br from-primary/20 to-primary/5 text-primary grid h-12 w-12 sm:h-14 sm:w-14 shrink-0 place-items-center rounded-xl sm:rounded-2xl border border-primary/10 shadow-inner">
              <s.icon className="h-5 w-5 sm:h-6 sm:w-6" />
            </span>
            <div>
              <p className="text-base sm:text-lg font-bold tracking-tight">{s.title}</p>
              <p className="text-muted-foreground mt-1.5 sm:mt-2 text-sm leading-relaxed">{s.body}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </Reveal>
  );
}

type ProductCardProps = {
  icon: React.ElementType;
  badge: string;
  title: string;
  description: string;
  features: string[];
  ctaText: string;
  ctaHref: string;
  secondaryCta: { text: string; href: string };
  screenshot: { src: string; alt: string; url: string };
  flipped?: boolean;
};

function ProductCard({
  icon: Icon,
  badge,
  title,
  description,
  features,
  ctaText,
  ctaHref,
  secondaryCta,
  screenshot,
  flipped,
}: ProductCardProps) {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [0, 1], [-3, 3]), SPRING.soft);
  const rotateY = useSpring(useTransform(mouseX, [0, 1], [-3, 3]), SPRING.soft);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width);
    mouseY.set((e.clientY - rect.top) / rect.height);
  };

  return (
    <div
      className="mt-16 sm:mt-20 md:mt-24 grid scroll-mt-24 items-center gap-8 sm:gap-12 lg:grid-cols-2 lg:gap-16 xl:gap-20"
      id={badge === "Product 01" ? "dpdp" : "sebi"}
    >
      {/* Screenshot with 3D tilt */}
      <Reveal delay={150} className={flipped ? "order-last lg:order-first" : undefined}>
        <motion.div
          style={{ rotateX, rotateY, perspective: 1200 }}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => { mouseX.set(0.5); mouseY.set(0.5); }}
          className="group relative"
        >
          {/* Glow behind screenshot */}
          <motion.div
            className="absolute -inset-2 sm:-inset-4 rounded-2xl sm:rounded-3xl bg-gradient-to-tr from-primary/20 to-accent/20 blur-xl sm:blur-2xl pointer-events-none"
            animate={{ opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          />
          <div className="relative rounded-xl sm:rounded-2xl border border-border/40 shadow-xl sm:shadow-2xl overflow-hidden">
            <BrowserFrame
              src={screenshot.src}
              alt={screenshot.alt}
              url={screenshot.url}
            />
          </div>
        </motion.div>
      </Reveal>

      {/* Product info */}
      <Reveal delay={300}>
        <motion.div
          className="flex flex-col"
          initial={{ opacity: 0, x: flipped ? -30 : 30 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="flex items-center gap-2 sm:gap-3">
            <motion.span
              whileHover={{ scale: 1.1, rotate: -5 }}
              transition={{ type: "spring", stiffness: 300 }}
              className="from-primary to-accent relative grid h-10 w-10 sm:h-12 sm:w-12 place-items-center rounded-lg sm:rounded-xl bg-gradient-to-br text-primary-foreground shadow-lg shadow-primary/20"
            >
              <Icon className="h-5 w-5 sm:h-6 sm:w-6 relative z-10" />
            </motion.span>
            <motion.span
              whileHover={{ scale: 1.05 }}
              className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-primary bg-primary/10 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full border border-primary/20"
            >
              {badge}
            </motion.span>
          </div>

          <h3 className="mt-4 sm:mt-6 text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight bg-gradient-to-br from-foreground to-foreground/80 bg-clip-text text-transparent">
            {title}
          </h3>
          <p className="text-muted-foreground mt-3 sm:mt-5 text-base sm:text-lg leading-relaxed">{description}</p>

          <ul className="mt-6 sm:mt-8 space-y-3 sm:space-y-4 text-sm font-medium">
            {features.map((f, i) => (
              <motion.li
                key={f}
                initial={{ opacity: 0, x: -10 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.1 * i, duration: 0.4 }}
                className="flex items-start gap-2.5 sm:gap-3"
              >
                <motion.span
                  whileHover={{ scale: 1.2 }}
                  className="flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full bg-success/15 text-success"
                >
                  <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </motion.span>
                <span className="leading-relaxed text-foreground/80 pt-0.5 text-sm sm:text-base">{f}</span>
              </motion.li>
            ))}
          </ul>

          <motion.div
            className="mt-8 sm:mt-10 flex flex-wrap gap-3 sm:gap-4"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3, duration: 0.5 }}
          >
            <Button href={ctaHref} size="lg" className="group rounded-xl h-10 sm:h-12 px-5 sm:px-6 text-sm sm:text-base">
              {ctaText}{" "}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Button>
            <Button href={secondaryCta.href} size="lg" variant="outline" className="rounded-xl h-10 sm:h-12 px-5 sm:px-6 text-sm sm:text-base backdrop-blur-sm bg-background/50 hover:bg-muted">
              {secondaryCta.text}
            </Button>
          </motion.div>
        </motion.div>
      </Reveal>
    </div>
  );
}

const dpdpData = {
  icon: ShieldCheck,
  badge: "Product 01",
  title: "DPDP Act 2023 Compliance Suite",
  description:
    "India's Digital Personal Data Protection Act, end to end — from a structured 250-question assessment to the operational registers a Data Fiduciary must run every day.",
  features: [
    "Structured assessment with readiness scoring and an AI-refined action plan",
    "RoPA, DPIA, consent ledger, processor DPAs and breach-incident registers",
    "Data-principal request (DPR) portal with statutory SLA clocks",
    "Continuous monitoring, evidence hub and one-click audit pack",
  ],
  ctaText: "Start DPDP assessment",
  ctaHref: "/signup",
  secondaryCta: { text: "See all features", href: "/features" },
  screenshot: {
    src: "/marketing/shot-governance.png",
    alt: "DPDP governance hub",
    url: "app.governanceops.ai/governance",
  },
};

const sebiData = {
  icon: Landmark,
  badge: "Product 02",
  title: "SEBI CSCRF Compliance Suite",
  description:
    "SEBI's Cyber Security & Cyber Resilience Framework for regulated entities — graded to your RE category, with the Annexure-K Cyber Capability Index computed from real measured values.",
  features: [
    "RE-category scoping per the official exemption matrix (MII to self-certification)",
    "CCI workbook with all 23 weighted parameters and maturity bands",
    "VAPT, cyber-audit, exception and SBOM registers with statutory timelines",
    "Compliance calendar with escalations, board reports and MD/CEO declarations",
  ],
  ctaText: "Start SEBI CSCRF",
  ctaHref: "/signup",
  secondaryCta: { text: "View pricing", href: "/pricing" },
  screenshot: {
    src: "/marketing/shot-sebi-workspace.png",
    alt: "SEBI CSCRF workspace",
    url: "app.governanceops.ai/sebi",
  },
  flipped: true,
};

const pillars: Pillar[] = [
  {
    icon: ShieldCheck,
    title: "One workspace",
    body: "Both products share evidence, approvals, notifications and the audit pack.",
  },
  {
    icon: Landmark,
    title: "Statutory calendars",
    body: "Filing cadences and deadlines derived from the regulations — with escalation.",
  },
  {
    icon: Check,
    title: "Audit-ready output",
    body: "Executive, board and auditor packs in PDF, Excel and ZIP — in one click.",
  },
];

export function LandingProducts() {
  return (
    <section className="relative" id="products">
      <div className="layout-container py-16 sm:py-20 md:py-24">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <span className="text-primary inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[10px] sm:text-xs font-bold tracking-widest uppercase">
              Two products, one platform
            </span>
            <h2 className="mt-4 sm:mt-6 text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight bg-gradient-to-b from-foreground to-foreground/70 bg-clip-text text-transparent pb-2">
              Pick your framework. Get a complete compliance suite.
            </h2>
            <p className="text-muted-foreground mt-4 sm:mt-6 text-base sm:text-lg leading-relaxed">
              Each framework ships as a standalone product — its own assessment, registers, calendar and audit-ready reporting — on one unified workspace.
            </p>
          </div>
        </Reveal>

        <div className="mt-8 sm:mt-10">
          <ProductCard {...dpdpData} />
          <ProductCard {...sebiData} />
          <PlatformPillars pillars={pillars} />
        </div>
      </div>
    </section>
  );
}
