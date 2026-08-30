"use client";

import { ArrowRight, Check, Play, ShieldCheck } from "lucide-react";
import { motion, useScroll, useTransform } from "framer-motion";
import { Button } from "@/components/ui";
import { BrowserFrame, Reveal, TrustStrip } from "./hooks";

type LandingHeroProps = {
  eyebrow: string;
  title: React.ReactNode;
  subtitle: string;
  ctaPrimary: string;
  ctaSecondary: string;
  trust: string[];
  screenshot: { src: string; alt: string; url: string };
};

export function LandingHero({
  eyebrow,
  title,
  subtitle,
  ctaPrimary,
  ctaSecondary,
  trust,
  screenshot,
}: LandingHeroProps) {
  const { scrollY } = useScroll();
  const heroTextY = useTransform(scrollY, [0, 600], [0, -40]);
  const heroTextOpacity = useTransform(scrollY, [0, 500], [1, 0.3]);

  return (
    <section className="relative isolate overflow-hidden pb-12 sm:pb-16 md:pb-20">
      {/* Background — restrained, doesn't fight content */}
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="from-primary/[0.04] absolute inset-0 bg-gradient-to-b via-transparent to-transparent" />
        <motion.div
          className="bg-primary/20 absolute top-0 left-1/2 h-[280px] w-[90vw] max-w-[800px] -translate-x-1/2 rounded-full blur-[100px] sm:h-[360px] sm:blur-[120px]"
          animate={{ scale: [1, 1.06, 1], opacity: [0.5, 0.8, 0.5] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#000_1px,transparent_1px),linear-gradient(to_bottom,#000_1px,transparent_1px)] bg-[size:32px_32px] opacity-[0.03]" />
      </div>

      <motion.div
        style={{ y: heroTextY, opacity: heroTextOpacity }}
        className="layout-container relative z-10 flex flex-col items-center pt-8 pb-10 text-center sm:pt-12 sm:pb-14 md:pt-16 md:pb-16"
      >
        {/* Brand name — large gradient text with security icon */}
        <Reveal>
          <div className="inline-flex items-center justify-center gap-2 text-xl font-extrabold tracking-tight sm:text-2xl md:text-3xl">
            <ShieldCheck className="text-primary h-6 w-6 sm:h-7 sm:w-7" />
            <span className="text-foreground">Dataspace</span>
            <span className="from-primary to-accent-foreground bg-gradient-to-r bg-clip-text text-transparent">
              GovernanceOps AI
            </span>
          </div>
        </Reveal>

        {/* Framework eyebrow */}
        <Reveal delay={120}>
          <div className="bg-primary/10 border-primary/20 mt-3 inline-flex items-center rounded-full border px-5 py-1.5 text-xs font-bold shadow-[0_0_20px_rgba(83,74,183,0.35)] sm:mt-4 sm:text-sm">
            <span className="mr-1.5">✨</span>
            <span className="from-primary to-primary animate-[text-gradient_3s_linear_infinite] bg-gradient-to-r via-[#a855f7] bg-[length:200%_auto] bg-clip-text text-transparent">
              {eyebrow}
            </span>
          </div>
        </Reveal>

        {/* Main heading */}
        <Reveal delay={220}>
          <h1 className="mt-5 max-w-5xl text-[2.25rem] leading-[1.08] font-extrabold tracking-tight sm:mt-7 sm:text-5xl md:text-5xl lg:text-6xl xl:text-7xl">
            {title}
          </h1>
        </Reveal>

        {/* Subtitle */}
        <Reveal delay={340}>
          <p className="text-muted-foreground mt-5 max-w-2xl px-2 text-base leading-relaxed sm:mt-7 sm:text-lg md:text-xl">
            {subtitle}
          </p>
        </Reveal>

        {/* CTAs */}
        <Reveal delay={460}>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3 sm:mt-11 sm:gap-4">
            <Button
              href="/signup"
              size="lg"
              variant="primary"
              className="shadow-primary/25 hover:shadow-primary/30 h-12 rounded-full px-7 text-sm font-bold shadow-xl transition-all hover:-translate-y-0.5 hover:shadow-2xl sm:h-14 sm:px-9 sm:text-base"
            >
              {ctaPrimary}
              <ArrowRight className="ml-2 h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
            <Button
              href="/contact"
              size="lg"
              variant="secondary"
              className="h-12 rounded-full px-7 text-sm font-bold transition-all hover:-translate-y-0.5 sm:h-14 sm:px-9 sm:text-base"
            >
              <Play className="mr-2 h-4 w-4 sm:h-5 sm:w-5" />
              {ctaSecondary}
            </Button>
          </div>
        </Reveal>

        {/* Trust list */}
        <Reveal delay={580}>
          <ul className="text-muted-foreground mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-2 text-xs font-medium sm:mt-14 sm:gap-x-8 sm:gap-y-3 sm:text-sm">
            {trust.map((item) => (
              <li key={item} className="flex items-center gap-1.5 sm:gap-2">
                <Check className="text-primary h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Reveal>
      </motion.div>

      {/* Screenshot */}
      <div className="layout-container relative z-10 mt-2 pb-8 sm:mt-4 sm:pb-12">
        <Reveal delay={700}>
          <div className="border-border bg-card/60 shadow-primary/5 mx-auto max-w-5xl rounded-xl border p-1.5 shadow-2xl backdrop-blur-sm sm:rounded-2xl sm:p-2 md:p-4 xl:max-w-6xl">
            <div className="border-border overflow-hidden rounded-lg border shadow-sm sm:rounded-xl">
              <BrowserFrame
                src={screenshot.src}
                alt={screenshot.alt}
                url={screenshot.url}
                priority
              />
            </div>
          </div>
        </Reveal>
      </div>

      <TrustStrip />
    </section>
  );
}
