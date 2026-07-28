"use client";

import { ShieldCheck, TrendingUp, Globe } from "lucide-react";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { Counter, Reveal } from "./hooks";

type StatItem = {
  end: number;
  suffix: string;
  label: string;
  icon: typeof ShieldCheck;
};

type StatsSectionProps = {
  stats?: StatItem[];
};

export function StatsSection({ stats }: StatsSectionProps) {
  const t = useTranslations("Home");

  const defaultStats: StatItem[] = [
    { end: 4, suffix: "+", label: t("stat1Label"), icon: ShieldCheck },
    { end: 250, suffix: "cr", label: t("stat2Label"), icon: TrendingUp },
    { end: 2, suffix: "", label: t("stat3Label"), icon: Globe },
  ];

  const items = stats ?? defaultStats;

  return (
    <section className="relative py-12 sm:py-16 md:py-24">
      {/* Background ambient glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-5xl h-[200px] sm:h-[300px] bg-gradient-to-r from-primary/5 via-accent/5 to-primary/5 blur-[80px] sm:blur-[100px] rounded-full pointer-events-none -z-10" />

      <div className="layout-container relative z-10">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 sm:gap-6 sm:grid-cols-3">
          {items.map((s, i) => (
            <Reveal key={s.label} delay={150 * (i + 1)}>
              <motion.div
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className="group relative rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl p-6 sm:p-8 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:bg-card/60 overflow-hidden"
                style={{ perspective: 800 }}
              >
                {/* Glow that scales on hover */}
                <motion.div
                  className="absolute -right-6 -top-6 h-20 w-20 sm:h-24 sm:w-24 rounded-full bg-primary/10 blur-xl pointer-events-none"
                  whileHover={{ scale: 2.5, opacity: 0.4 }}
                  transition={{ duration: 0.6 }}
                />
                <div className="relative z-10">
                  <Counter
                    end={s.end}
                    suffix={s.suffix}
                    label={s.label}
                    icon={s.icon}
                  />
                </div>
              </motion.div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
