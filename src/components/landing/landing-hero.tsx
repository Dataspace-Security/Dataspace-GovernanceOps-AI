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
        <div className="absolute inset-0 bg-gradient-to-b from-primary/[0.04] via-transparent to-transparent" />
        <motion.div
          className="absolute left-1/2 top-0 -translate-x-1/2 h-[280px] w-[90vw] max-w-[800px] rounded-full bg-primary/20 blur-[100px] sm:h-[360px] sm:blur-[120px]"
          animate={{ scale: [1, 1.06, 1], opacity: [0.5, 0.8, 0.5] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
        <div className="absolute inset-0 opacity-[0.03] bg-[linear-gradient(to_right,#000_1px,transparent_1px),linear-gradient(to_bottom,#000_1px,transparent_1px)] bg-[size:32px_32px]" />
      </div>

      <motion.div
        style={{ y: heroTextY, opacity: heroTextOpacity }}
        className="layout-container relative z-10 flex flex-col items-center pt-8 sm:pt-12 md:pt-16 pb-10 sm:pb-14 md:pb-16 text-center"
      >
        {/* Brand name — large gradient text with security icon */}
        <Reveal>
          <div className="inline-flex items-center justify-center gap-2 text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight">
            <ShieldCheck className="h-6 w-6 sm:h-7 sm:w-7 text-primary" />
            <span className="text-foreground">Dataspace</span>
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-primary to-accent-foreground">
              GovernanceOps AI
            </span>
          </div>
        </Reveal>

        {/* Framework eyebrow */}
        <Reveal delay={120}>
            <div className="mt-3 sm:mt-4 inline-flex items-center rounded-full bg-primary/10 border border-primary/20 px-5 py-1.5 text-xs sm:text-sm font-bold shadow-[0_0_20px_rgba(83,74,183,0.35)]">
              <span className="mr-1.5">✨</span>
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-primary via-[#a855f7] to-primary bg-[length:200%_auto] animate-[text-gradient_3s_linear_infinite]">
                {eyebrow}
              </span>
            </div>
        </Reveal>

        {/* Main heading */}
        <Reveal delay={220}>
          <h1 className="mt-5 sm:mt-7 max-w-5xl text-[2.25rem] leading-[1.08] sm:text-5xl md:text-5xl lg:text-6xl xl:text-7xl font-extrabold tracking-tight">
            {title}
          </h1>
        </Reveal>

        {/* Subtitle */}
        <Reveal delay={340}>
          <p className="mt-5 sm:mt-7 max-w-2xl text-base sm:text-lg md:text-xl leading-relaxed text-muted-foreground px-2">
            {subtitle}
          </p>
        </Reveal>

        {/* CTAs */}
        <Reveal delay={460}>
          <div className="mt-9 sm:mt-11 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <Button
              href="/signup"
              size="lg"
              variant="primary"
              className="h-12 sm:h-14 rounded-full px-7 sm:px-9 text-sm sm:text-base font-bold shadow-xl shadow-primary/25 transition-all hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-primary/30"
            >
              {ctaPrimary}
              <ArrowRight className="ml-2 h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
            <Button
              href="/contact"
              size="lg"
              variant="secondary"
              className="h-12 sm:h-14 rounded-full px-7 sm:px-9 text-sm sm:text-base font-bold transition-all hover:-translate-y-0.5"
            >
              <Play className="mr-2 h-4 w-4 sm:h-5 sm:w-5" />
              {ctaSecondary}
            </Button>
          </div>
        </Reveal>

        {/* Trust list */}
        <Reveal delay={580}>
          <ul className="mt-10 sm:mt-14 flex flex-wrap items-center justify-center gap-x-5 sm:gap-x-8 gap-y-2 sm:gap-y-3 text-xs sm:text-sm font-medium text-muted-foreground px-2">
            {trust.map((item) => (
              <li key={item} className="flex items-center gap-1.5 sm:gap-2">
                <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Reveal>
      </motion.div>

      {/* Screenshot */}
      <div className="layout-container relative z-10 mt-2 sm:mt-4 pb-8 sm:pb-12">
        <Reveal delay={700}>
          <div className="mx-auto max-w-5xl xl:max-w-6xl rounded-xl sm:rounded-2xl border border-border bg-card/60 p-1.5 sm:p-2 shadow-2xl shadow-primary/5 backdrop-blur-sm md:p-4">
            <div className="overflow-hidden rounded-lg sm:rounded-xl border border-border shadow-sm">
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