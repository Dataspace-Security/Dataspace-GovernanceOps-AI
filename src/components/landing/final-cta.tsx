"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui";

export function FinalCTA() {
  const t = useTranslations("Home");

  return (
    <section className="relative overflow-hidden py-24 sm:py-32">
      <div className="layout-container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-10% 0px" }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-[2.5rem] p-[1px] shadow-[0_20px_80px_-20px_rgba(83,74,183,0.5)]"
        >
          {/* Animated gradient border */}
          <span className="absolute inset-[-1000%] animate-[spin_4s_linear_infinite] bg-[conic-gradient(from_90deg_at_50%_50%,#534ab7_0%,#a59bf5_50%,#534ab7_100%)]" />

          {/* Main Card Content */}
          <div className="relative h-full w-full rounded-[2.5rem] bg-gradient-to-br from-[#15122b] to-[#251f4d] px-6 py-20 text-center sm:px-16 sm:py-24">
            {/* Subtle background texture inside the card */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff_1px,transparent_1px),linear-gradient(to_bottom,#ffffff_1px,transparent_1px)] bg-[size:24px_24px] opacity-[0.05]"></div>

            {/* Soft inner glow */}
            <div className="bg-primary/40 pointer-events-none absolute top-0 left-1/2 h-40 w-[80%] -translate-x-1/2 rounded-full blur-[80px]" />

            <div className="relative z-10 mx-auto max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-white shadow-sm backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                {t("ctaButton")}
              </span>

              <h2 className="mt-8 text-4xl font-extrabold tracking-tight text-white drop-shadow-md sm:text-5xl md:text-6xl">
                {t("ctaTitle")}
              </h2>

              <p className="mt-6 text-lg leading-relaxed font-medium text-white/80 sm:text-xl md:text-2xl">
                {t("ctaBody")}
              </p>

              <div className="mt-10 flex flex-wrap justify-center gap-4">
                <Button
                  href="/signup"
                  size="lg"
                  className="h-14 rounded-full bg-white px-10 text-base font-bold shadow-[0_0_30px_rgba(255,255,255,0.2)] transition-transform hover:scale-105 hover:bg-white/90"
                >
                  <span className="inline-flex items-center text-[#15122b]">
                    {t("ctaButton")} <ArrowRight className="ml-2 h-5 w-5" />
                  </span>
                </Button>
                <Button
                  href="/contact"
                  size="lg"
                  variant="outline"
                  className="h-14 rounded-full border-white/30 bg-white/5 px-10 text-base font-bold text-white backdrop-blur-md transition-transform hover:scale-105 hover:bg-white/10"
                >
                  Book Demo
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
