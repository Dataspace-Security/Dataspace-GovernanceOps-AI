"use client";

import { motion, type Variants } from "framer-motion";
import { Quote } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui";

export type Testimonial = {
  quote: string;
  name: string;
  org: string;
};

type TestimonialsSectionProps = {
  items?: Testimonial[];
};

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 60, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.7, ease: EASE_OUT },
  },
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15,
      delayChildren: 0.2,
    },
  },
};

function TestimonialCard({ quote, name, org }: Testimonial) {
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

  return (
    <motion.div
      variants={cardVariants}
      whileHover={{
        y: -8,
        scale: 1.02,
        transition: { type: "spring", stiffness: 300, damping: 20 },
      }}
    >
      <Card className="relative flex h-full flex-col justify-between overflow-hidden p-5 sm:p-6 md:p-8">
        {/* Decorative gradient on hover */}
        <motion.div
          className="from-primary/20 to-accent/10 pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-gradient-to-br blur-2xl"
          initial={{ opacity: 0 }}
          whileHover={{ opacity: 1 }}
          transition={{ duration: 0.6 }}
        />

        <div className="relative z-10">
          <Quote className="text-primary/30 mb-4 h-8 w-8" />
          <p className="text-foreground/90 text-[15px] leading-relaxed">
            {quote}
          </p>
        </div>
        <div className="relative z-10 mt-6 flex items-center gap-3">
          <motion.div
            whileHover={{ scale: 1.1, rotate: -5 }}
            transition={{ type: "spring", stiffness: 300 }}
            className="bg-primary/10 text-primary flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold"
          >
            {initials}
          </motion.div>
          <div>
            <p className="text-sm font-semibold">{name}</p>
            <p className="text-muted-foreground text-xs">{org}</p>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

const defaultItems: Testimonial[] = [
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

export function TestimonialsSection({ items }: TestimonialsSectionProps) {
  const t = useTranslations("Home");
  const testimonials = items ?? defaultItems;

  return (
    <section className="section-pad">
      <div className="layout-container">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-10% 0px" }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="text-primary text-xs font-bold tracking-widest uppercase">
            {t("testimonialsEyebrow")}
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t("testimonialsTitle")}
          </h2>
        </motion.div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-10% 0px" }}
          className="layout-grid mt-14"
        >
          {testimonials.map((item) => (
            <TestimonialCard key={item.name} {...item} />
          ))}
        </motion.div>
      </div>
    </section>
  );
}
