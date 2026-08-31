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
      <div className="from-primary/5 via-accent/5 to-primary/5 pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[200px] w-full max-w-5xl -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-r blur-[80px] sm:h-[300px] sm:blur-[100px]" />

      <div className="layout-container relative z-10">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
          {items.map((s, i) => (
            <Reveal key={s.label} delay={150 * (i + 1)}>
              <motion.div
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className="group border-border/50 bg-card/40 hover:bg-card/60 relative overflow-hidden rounded-2xl border p-6 shadow-sm backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-xl sm:rounded-3xl sm:p-8"
                style={{ perspective: 800 }}
              >
                {/* Glow that scales on hover */}
                <motion.div
                  className="bg-primary/10 pointer-events-none absolute -top-6 -right-6 h-20 w-20 rounded-full blur-xl sm:h-24 sm:w-24"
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
